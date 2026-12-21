import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import {
  audit,
  deviceTokenHash,
  requestInfo,
  startSession,
  type AdminSession,
} from "../auth";
import {
  addPasskey,
  findDevice,
  getPasskey,
  getStaff,
  listPasskeys,
  touchPasskey,
} from "./store";
import { homeFor } from "./roles";
import { LOCKED } from "./flow";

/*
 * Fingerprint / face unlock / passkey sign-in (Team Login blueprint, step 2).
 * A passkey checks the person on their own device, so it counts as both the
 * password and the second step. Challenges live in a 5-minute signed cookie.
 */

const CHALLENGE_COOKIE = "eels_wa";
const RP_NAME = "EELS Team Portal";

function key(): Uint8Array {
  const raw =
    process.env.AUTH_SECRET?.trim() ||
    (process.env.NODE_ENV === "production" ? "" : "eels-dev-secret-change-me-in-production-0123456789");
  if (!raw) throw new Error("AUTH_SECRET must be set in production.");
  return new TextEncoder().encode(`passkey:${raw}`);
}

/** The site's own address for this request (works on previews too). */
async function relyingParty(): Promise<{ rpID: string; origin: string }> {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "localhost").split(",")[0].trim();
  const proto = (h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")).split(",")[0];
  return { rpID: host.replace(/:\d+$/, ""), origin: `${proto}://${host}` };
}

async function saveChallenge(challenge: string, purpose: "register" | "login", userId = "") {
  const token = await new SignJWT({ c: challenge, p: purpose, u: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("300s")
    .sign(key());
  const store = await cookies();
  store.set(CHALLENGE_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 300,
  });
}

async function takeChallenge(purpose: "register" | "login"): Promise<{ challenge: string; userId: string } | null> {
  const store = await cookies();
  const token = store.get(CHALLENGE_COOKIE)?.value;
  store.delete(CHALLENGE_COOKIE); // each challenge is used once
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    if (payload.p !== purpose) return null;
    return { challenge: String(payload.c), userId: String(payload.u ?? "") };
  } catch {
    return null;
  }
}

/* ------------------------------- Add a passkey ----------------------------- */

export async function registrationOptions(session: AdminSession) {
  const { rpID } = await relyingParty();
  const existing = await listPasskeys(session.id);
  const options = await generateRegistrationOptions({
    rpName: RP_NAME,
    rpID,
    userName: session.email,
    userDisplayName: session.name,
    userID: new TextEncoder().encode(session.id),
    attestationType: "none",
    excludeCredentials: existing.map((k) => ({ id: k.id, transports: k.transports })),
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
  });
  await saveChallenge(options.challenge, "register", session.id);
  return options;
}

export async function finishRegistration(
  session: AdminSession,
  response: RegistrationResponseJSON,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const saved = await takeChallenge("register");
  if (!saved || saved.userId !== session.id) return { ok: false, message: "That took too long. Please try again." };
  const { rpID, origin } = await relyingParty();
  try {
    const result = await verifyRegistrationResponse({
      response,
      expectedChallenge: saved.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    });
    if (!result.verified) return { ok: false, message: "The passkey could not be checked." };
    const cred = result.registrationInfo.credential;
    const info = await requestInfo();
    await addPasskey({
      id: cred.id,
      userId: session.id,
      publicKey: Buffer.from(cred.publicKey).toString("base64url"),
      counter: cred.counter,
      transports: cred.transports ?? [],
      label: info.device,
    });
    await audit(session, "Passkey added", info.device);
    return { ok: true };
  } catch (err) {
    console.warn("[passkey] registration failed", err);
    return { ok: false, message: "The passkey could not be added. Please try again." };
  }
}

/* --------------------------- Sign in with a passkey ------------------------ */

export async function loginOptions() {
  const { rpID } = await relyingParty();
  // No account list is sent, so the page never reveals who works here.
  const options = await generateAuthenticationOptions({ rpID, userVerification: "required" });
  await saveChallenge(options.challenge, "login");
  return options;
}

export async function finishLogin(
  response: AuthenticationResponseJSON,
): Promise<{ ok: true; next: string } | { ok: false; message: string; status: number }> {
  const saved = await takeChallenge("login");
  if (!saved) return { ok: false, status: 401, message: "That took too long. Please try again." };
  const passkey = await getPasskey(response.id);
  const user = passkey ? await getStaff(passkey.userId) : null;
  if (!passkey || !user || user.status !== "active") {
    return { ok: false, status: 401, message: "This passkey isn't linked to an active team account." };
  }
  if (user.lockedUntil && Date.parse(user.lockedUntil) > Date.now()) {
    return { ok: false, status: 429, message: LOCKED };
  }
  const { rpID, origin } = await relyingParty();
  try {
    const result = await verifyAuthenticationResponse({
      response,
      expectedChallenge: saved.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
      credential: {
        id: passkey.id,
        publicKey: new Uint8Array(Buffer.from(passkey.publicKey, "base64url")),
        counter: passkey.counter,
        transports: passkey.transports,
      },
    });
    if (!result.verified) {
      await audit({ id: user.id, name: user.name }, "Failed sign-in", "Passkey not accepted");
      return { ok: false, status: 401, message: "The passkey could not be checked." };
    }
    await touchPasskey(passkey.id, result.authenticationInfo.newCounter);
  } catch (err) {
    console.warn("[passkey] login failed", err);
    await audit({ id: user.id, name: user.name }, "Failed sign-in", "Passkey error");
    return { ok: false, status: 401, message: "The passkey could not be checked." };
  }

  const info = await requestInfo();
  const hash = await deviceTokenHash();
  const trusted = hash ? Boolean(await findDevice(user.id, hash)) : false;
  await startSession(user, trusted && info.mobile);
  await audit({ id: user.id, name: user.name }, "Signed in", `Passkey (${passkey.label})`);
  return { ok: true, next: homeFor(user.role) };
}
