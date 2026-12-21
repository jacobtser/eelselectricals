import { alertOwner, audit, getPending, requestInfo, setPending, type AdminSession } from "../auth";
import { sendMail } from "../email";
import { site } from "../site";
import { normalizeGhanaPhone } from "../contact";
import {
  countStaff,
  createStaff,
  getStaff,
  getStaffByEmail,
  peekToken,
  removeDevices,
  removePasskeys,
  saveToken,
  updateStaff,
  consumeToken,
  type StaffUser,
} from "./store";
import { hashPassword, passwordProblem, randomToken, sha256 } from "./crypto";
import { assignableRoles, isRole, roleLabels, type Role } from "./roles";

export const INVITE_HOURS = 48;
export const RESET_MINUTES = 15;

type Result<T = object> = ({ ok: true } & T) | { ok: false; message: string; status: number };

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* --------------------------------- Helpers -------------------------------- */

/** Owners can manage anyone; Managers anyone except Owners. */
function mayManage(actor: AdminSession, target: StaffUser): boolean {
  if (actor.id === target.id) return false;
  if (actor.role === "owner") return true;
  if (actor.role === "manager") return target.role !== "owner";
  return false;
}

async function issueLink(user: StaffUser, kind: "invite" | "reset"): Promise<string> {
  const raw = randomToken();
  const minutes = kind === "invite" ? INVITE_HOURS * 60 : RESET_MINUTES;
  await saveToken({
    hash: sha256(raw),
    userId: user.id,
    kind,
    expiresAt: new Date(Date.now() + minutes * 60_000).toISOString(),
  });
  return `${site.url}/admin/${kind}/${raw}`;
}

async function emailLink(user: StaffUser, kind: "invite" | "reset", link: string) {
  const subject =
    kind === "invite" ? "You're invited to the EELS team portal" : "Reset your EELS team portal password";
  const intro =
    kind === "invite"
      ? `You've been added to the EELS team portal as ${roleLabels[user.role]}. Open this link within ${INVITE_HOURS} hours to set your password. It works once.`
      : `Open this link within ${RESET_MINUTES} minutes to choose a new password. It works once. If you didn't ask for this, ignore this email.`;
  return sendMail({
    to: user.email,
    subject,
    text: `${intro}\n\n${link}`,
    html: `<div style="font-family:sans-serif;line-height:1.5"><p>Hello ${user.name.replace(/</g, "&lt;")},</p><p>${intro}</p><p><a href="${link}">${link}</a></p><p style="color:#6b7a90;font-size:12px">EELS team portal</p></div>`,
  });
}

/** Text a manager can send on WhatsApp when the invite email is not set up. */
export function inviteWhatsAppText(name: string, link: string) {
  return `Hello ${name}, you've been added to the EELS team portal. Open this link within ${INVITE_HOURS} hours to set your password (it works once): ${link}`;
}

/* ------------------------------ First Owner -------------------------------- */

export async function createFirstOwner(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
}): Promise<Result<{ next: string }>> {
  const pending = await getPending();
  if (!pending || pending.purpose !== "setup") {
    return { ok: false, status: 401, message: "Setup timed out. Sign in again with the setup details." };
  }
  if ((await countStaff()) > 0) {
    return { ok: false, status: 409, message: "The Owner account already exists. Sign in instead." };
  }
  const name = input.name.trim().slice(0, 80);
  const email = input.email.trim().toLowerCase();
  if (name.length < 2) return { ok: false, status: 422, message: "Enter your full name." };
  if (!emailRe.test(email)) return { ok: false, status: 422, message: "Enter your work email." };
  const phone = normalizeGhanaPhone(input.phone) ?? "";
  const problem = await passwordProblem(input.password, [name, email.split("@")[0]]);
  if (problem) return { ok: false, status: 422, message: problem };

  const owner = await createStaff({
    name,
    email,
    phone,
    role: "owner",
    status: "active",
    passwordHash: await hashPassword(input.password),
    createdBy: null,
  });
  await updateStaff(owner.id, { rulesAcceptedAt: new Date().toISOString() });
  await audit({ id: owner.id, name: owner.name }, "Owner account created", "First setup");
  // The Owner must turn on the second step before reaching the portal.
  await setPending(owner.id, "enroll", false);
  return { ok: true, next: "/admin/two-step" };
}

/* --------------------------------- Invites -------------------------------- */

export async function inviteStaff(
  actor: AdminSession,
  input: { name: string; email: string; phone: string; role: string },
): Promise<Result<{ link: string; emailed: boolean; whatsapp: string; user: StaffUser }>> {
  const name = input.name.trim().slice(0, 80);
  const email = input.email.trim().toLowerCase();
  const phone = normalizeGhanaPhone(input.phone);
  if (name.length < 2) return { ok: false, status: 422, message: "Enter the person's full name." };
  if (!emailRe.test(email)) return { ok: false, status: 422, message: "Enter a valid email address." };
  if (!phone) return { ok: false, status: 422, message: "Enter a Ghana phone number, e.g. 024 412 3456." };
  if (!isRole(input.role) || !assignableRoles(actor.role).includes(input.role)) {
    return { ok: false, status: 403, message: "You can't give that role." };
  }
  if (await getStaffByEmail(email)) {
    return { ok: false, status: 409, message: "Someone with that email is already on the team." };
  }
  const user = await createStaff({
    name,
    email,
    phone,
    role: input.role,
    status: "invited",
    createdBy: actor.id,
  });
  const link = await issueLink(user, "invite");
  const mail = await emailLink(user, "invite", link);
  await audit(actor, "Invited staff", `${name} as ${roleLabels[user.role]}`);
  return {
    ok: true,
    link,
    emailed: mail.ok,
    whatsapp: `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(inviteWhatsAppText(name, link))}`,
    user,
  };
}

export async function acceptInvite(input: {
  token: string;
  password: string;
  acceptRules: boolean;
}): Promise<Result<{ next: string }>> {
  const hash = sha256(input.token);
  const token = await peekToken(hash, "invite");
  if (!token) return { ok: false, status: 410, message: "This invite link has expired or was already used. Ask your manager for a new one." };
  const user = await getStaff(token.userId);
  if (!user || user.status !== "invited") {
    return { ok: false, status: 410, message: "This invite is no longer valid. Ask your manager for a new one." };
  }
  if (!input.acceptRules) return { ok: false, status: 422, message: "Please accept the staff rules to continue." };
  const problem = await passwordProblem(input.password, [user.name, user.email.split("@")[0]]);
  if (problem) return { ok: false, status: 422, message: problem };
  if (!(await consumeToken(hash))) {
    return { ok: false, status: 410, message: "This invite link was already used." };
  }
  await updateStaff(user.id, {
    passwordHash: await hashPassword(input.password),
    status: "active",
    rulesAcceptedAt: new Date().toISOString(),
    failedCount: 0,
    lockedUntil: null,
  });
  await audit({ id: user.id, name: user.name }, "Invite accepted", roleLabels[user.role]);
  const info = await requestInfo();
  await setPending(user.id, "enroll", info.mobile);
  return { ok: true, next: "/admin/two-step" };
}

/* ----------------------------- Password reset ----------------------------- */

/** Always gives the same answer, so nobody can find out who works here. */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await getStaffByEmail(email);
  if (!user || user.status !== "active") return;
  const link = await issueLink(user, "reset");
  const mail = await emailLink(user, "reset", link);
  await audit({ id: user.id, name: user.name }, "Password reset requested", mail.ok ? "Link emailed" : "Email not set up");
}

export async function resetPassword(input: { token: string; password: string }): Promise<Result<{ next: string }>> {
  const hash = sha256(input.token);
  const token = await peekToken(hash, "reset");
  if (!token) return { ok: false, status: 410, message: "This link has expired or was already used. Request a new one." };
  const user = await getStaff(token.userId);
  if (!user || user.status !== "active") return { ok: false, status: 410, message: "This link is no longer valid." };
  const problem = await passwordProblem(input.password, [user.name, user.email.split("@")[0]]);
  if (problem) return { ok: false, status: 422, message: problem };
  if (!(await consumeToken(hash))) return { ok: false, status: 410, message: "This link was already used." };
  await updateStaff(user.id, {
    passwordHash: await hashPassword(input.password),
    failedCount: 0,
    lockedUntil: null,
    bumpSessionVersion: true, // signs out every other device
  });
  await audit({ id: user.id, name: user.name }, "Password changed", "Reset link");
  // After a new password, the second step is checked again.
  const info = await requestInfo();
  await setPending(user.id, user.totpEnabled ? "verify" : "enroll", info.mobile);
  return { ok: true, next: user.totpEnabled ? "/admin/login/verify" : "/admin/two-step" };
}

/* ------------------------------ Team actions ------------------------------ */

export type TeamAction =
  | "role"
  | "reset-2fa"
  | "sign-out-all"
  | "disable"
  | "enable"
  | "unlock"
  | "new-invite"
  | "reset-link";

export async function teamAction(
  actor: AdminSession,
  targetId: string,
  action: TeamAction,
  role?: string,
): Promise<Result<{ link?: string; emailed?: boolean; whatsapp?: string }>> {
  const target = await getStaff(targetId);
  if (!target) return { ok: false, status: 404, message: "That person was not found." };
  if (!mayManage(actor, target)) return { ok: false, status: 403, message: "You can't change this account." };
  const who = `${target.name} (${roleLabels[target.role]})`;

  switch (action) {
    case "role": {
      if (!isRole(role) || !assignableRoles(actor.role).includes(role)) {
        return { ok: false, status: 403, message: "You can't give that role." };
      }
      const from = roleLabels[target.role];
      await updateStaff(target.id, { role: role as Role, bumpSessionVersion: true });
      await audit(actor, "Role changed", `${target.name}: ${from} → ${roleLabels[role as Role]}`);
      await alertOwner(`${actor.name} changed ${target.name}'s role from ${from} to ${roleLabels[role as Role]}.`);
      return { ok: true };
    }
    case "reset-2fa":
      await updateStaff(target.id, {
        totpEnabled: false,
        totpSecret: null,
        totpLastStep: 0,
        backupCodeHashes: [],
        bumpSessionVersion: true,
      });
      await removeDevices(target.id);
      await removePasskeys(target.id);
      await audit(actor, "Second step reset", who);
      return { ok: true };
    case "sign-out-all":
      await updateStaff(target.id, { bumpSessionVersion: true });
      await removeDevices(target.id);
      await audit(actor, "Signed out all devices", who);
      return { ok: true };
    case "disable":
      await updateStaff(target.id, { status: "disabled", bumpSessionVersion: true });
      await removeDevices(target.id);
      await removePasskeys(target.id);
      await audit(actor, "Access disabled", who);
      await alertOwner(`${actor.name} disabled access for ${who}.`);
      return { ok: true };
    case "enable":
      if (!target.passwordHash) return { ok: false, status: 409, message: "Send a new invite instead." };
      await updateStaff(target.id, { status: "active", failedCount: 0, lockedUntil: null });
      await audit(actor, "Access restored", who);
      return { ok: true };
    case "unlock":
      await updateStaff(target.id, { failedCount: 0, lockedUntil: null });
      await audit(actor, "Account unlocked", who);
      return { ok: true };
    case "new-invite": {
      if (target.status !== "invited") return { ok: false, status: 409, message: "This person has already joined." };
      const link = await issueLink(target, "invite");
      const mail = await emailLink(target, "invite", link);
      await audit(actor, "Invite sent again", who);
      return {
        ok: true,
        link,
        emailed: mail.ok,
        whatsapp: `https://wa.me/${target.phone.replace(/\D/g, "")}?text=${encodeURIComponent(inviteWhatsAppText(target.name, link))}`,
      };
    }
    case "reset-link": {
      if (target.status !== "active") return { ok: false, status: 409, message: "This account is not active." };
      const link = await issueLink(target, "reset");
      const mail = await emailLink(target, "reset", link);
      await audit(actor, "Password reset link made", who);
      return {
        ok: true,
        link,
        emailed: mail.ok,
        whatsapp: `https://wa.me/${target.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hello ${target.name}, here is your EELS team portal password reset link. It works once and expires in ${RESET_MINUTES} minutes: ${link}`)}`,
      };
    }
    default:
      return { ok: false, status: 400, message: "Unknown action." };
  }
}
