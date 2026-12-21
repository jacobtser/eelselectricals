import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getStaff, logActivity, updateStaff, type StaffUser } from "./staff/store";
import { can, homeFor, type Level, type Module, type Role } from "./staff/roles";
import { sha256 } from "./staff/crypto";
import { sendOwnerWhatsApp } from "./whatsapp";
import { sendOwnerSms } from "./sms";
import { ownerEmail, sendMail } from "./email";

/*
 * Team portal sessions (Team Login blueprint, steps 3 and 6).
 *
 * Cookies (all httpOnly, SameSite=Strict, Secure in production):
 *   eels_staff    signed session. Laptop: ends after 8 hours without activity.
 *                 Trusted phone: 30 days. Carries the account's session
 *                 version, so "Sign out all devices" ends it at once.
 *   eels_pending  10-minute ticket between the password and the second step.
 *   eels_device   random token for a trusted phone (stored hashed).
 *   eels_recent   5-minute proof that the password was re-entered, needed
 *                 for exports, staff changes and other sensitive actions.
 */

export const SESSION_COOKIE = "eels_staff";
const PENDING_COOKIE = "eels_pending";
export const DEVICE_COOKIE = "eels_device";
const RECENT_COOKIE = "eels_recent";

export const LAPTOP_IDLE_SECONDS = 8 * 60 * 60;
export const PHONE_SECONDS = 30 * 24 * 60 * 60;
const PENDING_SECONDS = 10 * 60;
const RECENT_SECONDS = 5 * 60;

function secretKey(): Uint8Array | null {
  const raw = process.env.AUTH_SECRET?.trim();
  if (raw) return new TextEncoder().encode(raw);
  // Never fall back to a known secret in production: that would let anyone
  // forge a session cookie. Local development keeps a throwaway key.
  if (process.env.NODE_ENV === "production") return null;
  return new TextEncoder().encode("eels-dev-secret-change-me-in-production-0123456789");
}

/** True when session signing is safe to use in this environment. */
export function isAuthConfigured(): boolean {
  return secretKey() !== null;
}

const cookieBase = {
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

async function sign(payload: Record<string, unknown>, subject: string, seconds: number) {
  const key = secretKey();
  if (!key) throw new Error("AUTH_SECRET must be set in production.");
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(subject)
    .setIssuedAt()
    .setExpirationTime(`${seconds}s`)
    .sign(key);
}

async function read(token: string | undefined) {
  const key = secretKey();
  if (!key || !token) return null;
  try {
    const { payload } = await jwtVerify(token, key);
    return payload;
  } catch {
    return null;
  }
}

/* -------------------------------- Requests -------------------------------- */

export type RequestInfo = { ip: string; device: string; mobile: boolean };

/** Best-effort IP and a short device description for the activity log. */
export async function requestInfo(): Promise<RequestInfo> {
  const h = await headers();
  const ua = h.get("user-agent") ?? "";
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  return { ip, device: describeDevice(ua), mobile: isMobileUa(ua) };
}

export function isMobileUa(ua: string): boolean {
  return /Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(ua);
}

export function describeDevice(ua: string): string {
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\/|Opera/.test(ua)
      ? "Opera"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Firefox\//.test(ua)
          ? "Firefox"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Browser";
  const os = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad|iPod/.test(ua)
      ? "iPhone/iPad"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS X/.test(ua)
          ? "Mac"
          : /Linux/.test(ua)
            ? "Linux"
            : "unknown device";
  return `${browser} on ${os}`;
}

/* -------------------------------- Sessions -------------------------------- */

export type AdminSession = {
  /** Display name — kept as `user` for the existing admin screens. */
  user: string;
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
};

export async function startSession(user: StaffUser, mobile: boolean): Promise<void> {
  const seconds = mobile ? PHONE_SECONDS : LAPTOP_IDLE_SECONDS;
  const token = await sign({ sv: user.sessionVersion, m: mobile ? 1 : 0 }, user.id, seconds);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, { ...cookieBase, maxAge: seconds });
  store.delete(PENDING_COOKIE);
  await updateStaff(user.id, {
    lastActiveAt: new Date().toISOString(),
    failedCount: 0,
    lockedUntil: null,
  });
}

/** Re-issues the laptop session so it only ends after 8 idle hours. */
export async function refreshSession(): Promise<boolean> {
  const store = await cookies();
  const payload = await read(store.get(SESSION_COOKIE)?.value);
  if (!payload?.sub) return false;
  const user = await getStaff(String(payload.sub));
  if (!user || user.status !== "active" || user.sessionVersion !== Number(payload.sv)) return false;
  const mobile = Number(payload.m) === 1;
  if (!mobile) {
    const token = await sign({ sv: user.sessionVersion, m: 0 }, user.id, LAPTOP_IDLE_SECONDS);
    store.set(SESSION_COOKIE, token, { ...cookieBase, maxAge: LAPTOP_IDLE_SECONDS });
  }
  await updateStaff(user.id, { lastActiveAt: new Date().toISOString() });
  return true;
}

export async function getSession(): Promise<AdminSession | null> {
  const store = await cookies();
  const payload = await read(store.get(SESSION_COOKIE)?.value);
  if (!payload?.sub) return null;
  const user = await getStaff(String(payload.sub));
  // A disabled account, or one whose sessions were ended, is signed out at once.
  if (!user || user.status !== "active" || user.sessionVersion !== Number(payload.sv)) return null;
  return {
    user: user.name,
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
  };
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  store.delete(PENDING_COOKIE);
  store.delete(RECENT_COOKIE);
}

/** Any signed-in staff member. */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  return session;
}

/**
 * A signed-in staff member with at least `level` on `module`. People without
 * access are sent to their own home screen instead of seeing an error.
 */
export async function requirePermission(
  module: Module,
  level: Level = "view",
): Promise<AdminSession> {
  const session = await requireAdmin();
  if (!can(session.role, module, level)) redirect(homeFor(session.role));
  return session;
}

/** For API routes: the session if it has the access, otherwise null. */
export async function sessionWith(
  module: Module,
  level: Level = "view",
): Promise<AdminSession | null> {
  const session = await getSession();
  if (!session || !can(session.role, module, level)) return null;
  return session;
}

/* ----------------------------- Second step ticket ------------------------- */

export type PendingPurpose = "verify" | "enroll" | "setup";

export async function setPending(userId: string, purpose: PendingPurpose, trust: boolean) {
  const token = await sign({ p: purpose, t: trust ? 1 : 0 }, userId, PENDING_SECONDS);
  const store = await cookies();
  store.set(PENDING_COOKIE, token, { ...cookieBase, maxAge: PENDING_SECONDS });
}

export async function getPending(): Promise<{
  userId: string;
  purpose: PendingPurpose;
  trust: boolean;
} | null> {
  const store = await cookies();
  const payload = await read(store.get(PENDING_COOKIE)?.value);
  if (!payload?.sub) return null;
  return {
    userId: String(payload.sub),
    purpose: payload.p === "enroll" ? "enroll" : payload.p === "setup" ? "setup" : "verify",
    trust: Number(payload.t) === 1,
  };
}

/* ------------------------------ Trusted devices --------------------------- */

export async function deviceTokenHash(): Promise<string | null> {
  const store = await cookies();
  const raw = store.get(DEVICE_COOKIE)?.value;
  return raw ? sha256(raw) : null;
}

export async function setDeviceCookie(raw: string) {
  const store = await cookies();
  store.set(DEVICE_COOKIE, raw, { ...cookieBase, maxAge: PHONE_SECONDS });
}

/* ---------------------------- Re-check password --------------------------- */

export async function markRecentAuth(userId: string) {
  const token = await sign({ p: "recent" }, userId, RECENT_SECONDS);
  const store = await cookies();
  store.set(RECENT_COOKIE, token, { ...cookieBase, maxAge: RECENT_SECONDS });
}

/** True when this person re-entered their password in the last 5 minutes. */
export async function hasRecentAuth(userId: string): Promise<boolean> {
  const store = await cookies();
  const payload = await read(store.get(RECENT_COOKIE)?.value);
  return Boolean(payload && payload.p === "recent" && payload.sub === userId);
}

/* ------------------------------ Activity + alerts -------------------------- */

export async function audit(
  actor: { id: string | null; name: string } | null,
  action: string,
  detail = "",
): Promise<void> {
  const info = await requestInfo();
  await logActivity({
    actorId: actor?.id ?? null,
    actorName: actor?.name ?? "Unknown",
    action,
    detail,
    ip: info.ip,
    device: info.device,
  });
}

/**
 * Tells the owner straight away (blueprint: new device, repeated failed
 * sign-ins, role or price changes, customer export). Uses the alert channels
 * the site already has; any that are not set up are skipped quietly.
 */
export async function alertOwner(text: string): Promise<void> {
  const msg = `EELS team portal: ${text}`;
  await Promise.allSettled([
    sendOwnerWhatsApp(msg),
    sendOwnerSms(msg),
    sendMail({
      to: ownerEmail(),
      subject: `Team portal alert — ${text.slice(0, 60)}`,
      html: `<p style="font-family:sans-serif">${msg.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`,
      text: msg,
    }),
  ]);
}
