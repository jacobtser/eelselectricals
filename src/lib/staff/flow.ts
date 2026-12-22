import crypto from "node:crypto";
import {
  alertOwner,
  audit,
  deviceTokenHash,
  getPending,
  requestInfo,
  setDeviceCookie,
  setPending,
  startSession,
} from "../auth";
import {
  addDevice,
  countStaff,
  createStaff,
  findDevice,
  getStaff,
  getStaffByEmail,
  updateStaff,
  type StaffUser,
} from "./store";
import {
  decrypt,
  encrypt,
  hashPassword,
  newBackupCodes,
  newTotpSecret,
  normalizeBackupCode,
  otpauthUrl,
  randomToken,
  sha256,
  verifyPassword,
  verifyTotp,
} from "./crypto";
import { alwaysNeedsSecondStep, homeFor, roleLabels } from "./roles";
import { createRateLimiter } from "../security";

/* Lockout rules (blueprint step 6): 5 wrong tries locks for 15 minutes. */
export const MAX_TRIES = 5;
export const LOCK_MINUTES = 15;

/** One message for every wrong detail, so outsiders learn nothing. */
export const WRONG_DETAILS = "That email and password don't match. Check them and try again.";
export const LOCKED =
  "Too many tries. Wait 15 minutes, or ask your manager to unlock your account.";

/* Unknown emails get the same lockout, tracked in memory. */
const unknownEmailLimited = createRateLimiter(LOCK_MINUTES * 60_000, MAX_TRIES);

export type SignInResult =
  | { ok: true; next: string }
  | { ok: false; message: string; status: number };

function isLocked(user: StaffUser): boolean {
  return Boolean(user.lockedUntil && Date.parse(user.lockedUntil) > Date.now());
}

/** Counts a wrong try and locks the account at the limit. */
async function recordFailure(user: StaffUser, what: string): Promise<boolean> {
  const failed = user.failedCount + 1;
  const lock = failed >= MAX_TRIES;
  await updateStaff(user.id, {
    failedCount: lock ? 0 : failed,
    lockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : user.lockedUntil,
  });
  await audit({ id: user.id, name: user.name }, "Failed sign-in", what);
  if (lock) {
    await audit({ id: user.id, name: user.name }, "Account locked", `${MAX_TRIES} wrong tries`);
    await alertOwner(`${MAX_TRIES} failed sign-ins for ${user.name}; the account is locked for ${LOCK_MINUTES} minutes.`);
  }
  return lock;
}

/* ------------------------------ Step 1: password -------------------------- */

function adminEnv() {
  const username = (process.env.ADMIN_USERNAME || "admin").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  return { username, password };
}

/**
 * The ADMIN_USERNAME / ADMIN_PASSWORD from the hosting settings form a permanent
 * Owner login. A matching staff row is created on first use so the rest of the
 * portal has a real account id, role and activity log entry. No email or
 * authenticator setup is needed for this admin login.
 */
async function ensureEnvOwner(username: string, password: string): Promise<StaffUser> {
  const email = username.includes("@") ? username : `${username}@admin.local`;
  let user = await getStaffByEmail(email);
  if (!user) {
    user = await createStaff({
      name: username,
      email,
      phone: "",
      role: "owner",
      status: "active",
      passwordHash: await hashPassword(password),
      createdBy: null,
    });
    await updateStaff(user.id, {
      rulesAcceptedAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
    });
    await audit({ id: user.id, name: user.name }, "Owner account created", "Admin username and password");
    return (await getStaff(user.id))!;
  }
  if (user.role !== "owner" || user.status !== "active") {
    const updated = await updateStaff(user.id, {
      role: "owner",
      status: "active",
      failedCount: 0,
      lockedUntil: null,
    });
    return updated ?? user;
  }
  return user;
}

export async function signInWithPassword(input: {
  email: string;
  password: string;
  trust: boolean;
}): Promise<SignInResult> {
  const email = input.email.trim().toLowerCase();
  const info = await requestInfo();

  // Admin username and password from the hosting settings sign in directly as
  // the Owner, without asking for an email or setting up a new account.
  const admin = adminEnv();
  if (admin.password && email === admin.username) {
    const a = crypto.createHash("sha256").update(`${email}:${input.password}`).digest();
    const b = crypto.createHash("sha256").update(`${admin.username}:${admin.password}`).digest();
    if (crypto.timingSafeEqual(a, b)) {
      const owner = await ensureEnvOwner(admin.username, admin.password);
      await startSession(owner, info.mobile);
      await audit({ id: owner.id, name: owner.name }, "Signed in", "Admin username and password");
      return { ok: true, next: homeFor(owner.role) };
    }
  }

  // First run: no staff accounts yet. The username and password already set
  // in the hosting settings (ADMIN_USERNAME / ADMIN_PASSWORD) open a one-time
  // setup screen to create the Owner account, so nobody is locked out.
  if ((await countStaff()) === 0) {
    const expectedUser = (process.env.ADMIN_USERNAME || "admin").toLowerCase();
    const expectedPass = process.env.ADMIN_PASSWORD;
    if (!expectedPass) {
      return {
        ok: false,
        status: 503,
        message: "The team portal is not set up yet. Ask the site owner to finish setup.",
      };
    }
    const a = crypto.createHash("sha256").update(`${email}:${input.password}`).digest();
    const b = crypto.createHash("sha256").update(`${expectedUser}:${expectedPass}`).digest();
    if (!crypto.timingSafeEqual(a, b)) {
      if (unknownEmailLimited(`bootstrap:${info.ip}`)) return { ok: false, status: 429, message: LOCKED };
      return { ok: false, status: 401, message: WRONG_DETAILS };
    }
    await setPending("bootstrap", "setup", false);
    await audit(null, "Setup started", "First Owner account");
    return { ok: true, next: "/admin/setup" };
  }

  const user = await getStaffByEmail(email);
  if (!user || user.status !== "active") {
    await verifyPassword(input.password, null); // same timing as a real check
    if (unknownEmailLimited(email || info.ip)) return { ok: false, status: 429, message: LOCKED };
    return { ok: false, status: 401, message: WRONG_DETAILS };
  }
  if (isLocked(user)) return { ok: false, status: 429, message: LOCKED };

  if (!(await verifyPassword(input.password, user.passwordHash))) {
    const locked = await recordFailure(user, "Wrong password");
    return locked
      ? { ok: false, status: 429, message: LOCKED }
      : { ok: false, status: 401, message: WRONG_DETAILS };
  }

  const trust = input.trust && info.mobile;

  if (!user.totpEnabled) {
    await setPending(user.id, "enroll", trust);
    return { ok: true, next: "/admin/two-step" };
  }

  const hash = await deviceTokenHash();
  const trustedDevice = hash ? await findDevice(user.id, hash) : null;
  if (alwaysNeedsSecondStep(user.role) || !trustedDevice) {
    await setPending(user.id, "verify", trust);
    return { ok: true, next: "/admin/login/verify" };
  }

  await startSession(user, trustedDevice !== null && info.mobile);
  await audit({ id: user.id, name: user.name }, "Signed in", "Trusted device");
  return { ok: true, next: homeFor(user.role) };
}

/* --------------------------- Step 2: code or backup ----------------------- */

export async function completeSecondStep(code: string): Promise<SignInResult> {
  const pending = await getPending();
  if (!pending || pending.purpose !== "verify") {
    return { ok: false, status: 401, message: "Your sign-in timed out. Please sign in again." };
  }
  const user = await getStaff(pending.userId);
  if (!user || user.status !== "active" || !user.totpEnabled) {
    return { ok: false, status: 401, message: "Your sign-in timed out. Please sign in again." };
  }
  if (isLocked(user)) return { ok: false, status: 429, message: LOCKED };

  const secret = user.totpSecret ? decrypt(user.totpSecret) : null;
  const digits = code.replace(/\s/g, "");
  let usedBackup = false;
  let ok = false;

  if (/^\d{6}$/.test(digits) && secret) {
    const step = verifyTotp(secret, digits);
    // A code can be used only once.
    if (step !== null && step > user.totpLastStep) {
      ok = true;
      await updateStaff(user.id, { totpLastStep: step });
    }
  } else {
    const hashed = sha256(normalizeBackupCode(code));
    if (user.backupCodeHashes.includes(hashed)) {
      ok = true;
      usedBackup = true;
      await updateStaff(user.id, {
        backupCodeHashes: user.backupCodeHashes.filter((h) => h !== hashed),
      });
    }
  }

  if (!ok) {
    const locked = await recordFailure(user, "Wrong second-step code");
    return locked
      ? { ok: false, status: 429, message: LOCKED }
      : { ok: false, status: 401, message: "That code didn't work. Check the newest code in your app." };
  }

  const info = await requestInfo();
  const hash = await deviceTokenHash();
  const knownDevice = hash ? await findDevice(user.id, hash) : null;

  if (!knownDevice) {
    await audit({ id: user.id, name: user.name }, "New device", info.device);
    await alertOwner(`${user.name} (${roleLabels[user.role]}) signed in on a new device: ${info.device}.`);
  }

  let trusted = Boolean(knownDevice);
  if (pending.trust && info.mobile && !knownDevice) {
    const raw = randomToken();
    await addDevice({
      userId: user.id,
      tokenHash: sha256(raw),
      label: info.device,
      expiresAt: new Date(Date.now() + 30 * 24 * 3600_000).toISOString(),
    });
    await setDeviceCookie(raw);
    trusted = true;
  }

  const fresh = (await getStaff(user.id))!;
  await startSession(fresh, trusted && info.mobile);
  await audit(
    { id: user.id, name: user.name },
    "Signed in",
    usedBackup ? `Backup code used (${fresh.backupCodeHashes.length} left)` : "Authenticator code",
  );
  return { ok: true, next: homeFor(user.role) };
}

/* ----------------------- Second step setup (enrol) ------------------------ */

/** Creates (or returns) the authenticator key while setup is in progress. */
export async function enrollmentDetails(): Promise<
  { ok: true; secret: string; url: string; name: string } | { ok: false }
> {
  const pending = await getPending();
  if (!pending || pending.purpose !== "enroll") return { ok: false };
  const user = await getStaff(pending.userId);
  if (!user || user.status !== "active" || user.totpEnabled) return { ok: false };
  let secret = user.totpSecret ? decrypt(user.totpSecret) : null;
  if (!secret) {
    secret = newTotpSecret();
    await updateStaff(user.id, { totpSecret: encrypt(secret) });
  }
  return { ok: true, secret, url: otpauthUrl(secret, user.email), name: user.name };
}

export async function finishEnrollment(
  code: string,
): Promise<{ ok: true; backupCodes: string[]; next: string } | { ok: false; message: string; status: number }> {
  const pending = await getPending();
  if (!pending || pending.purpose !== "enroll") {
    return { ok: false, status: 401, message: "Setup timed out. Please sign in again." };
  }
  const user = await getStaff(pending.userId);
  const secret = user?.totpSecret ? decrypt(user.totpSecret) : null;
  if (!user || !secret || user.status !== "active") {
    return { ok: false, status: 401, message: "Setup timed out. Please sign in again." };
  }
  const step = verifyTotp(secret, code);
  if (step === null) {
    return { ok: false, status: 401, message: "That code didn't match. Enter the 6 digits shown in your app now." };
  }
  const codes = newBackupCodes();
  await updateStaff(user.id, {
    totpEnabled: true,
    totpLastStep: step,
    backupCodeHashes: codes.map((c) => sha256(normalizeBackupCode(c))),
  });

  const info = await requestInfo();
  if (pending.trust && info.mobile) {
    const raw = randomToken();
    await addDevice({
      userId: user.id,
      tokenHash: sha256(raw),
      label: info.device,
      expiresAt: new Date(Date.now() + 30 * 24 * 3600_000).toISOString(),
    });
    await setDeviceCookie(raw);
  }
  const fresh = (await getStaff(user.id))!;
  await startSession(fresh, pending.trust && info.mobile);
  await audit({ id: user.id, name: user.name }, "Second step turned on", "Authenticator app");
  return { ok: true, backupCodes: codes, next: homeFor(user.role) };
}
