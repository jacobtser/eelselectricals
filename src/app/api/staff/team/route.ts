import { NextResponse } from "next/server";
import { hasRecentAuth, sessionWith } from "@/lib/auth";
import { inviteStaff, teamAction, type TeamAction } from "@/lib/staff/team";
import { fail, readJson, str } from "@/lib/staff/http";

export const runtime = "nodejs";

const actions: TeamAction[] = [
  "role",
  "reset-2fa",
  "sign-out-all",
  "disable",
  "enable",
  "unlock",
  "new-invite",
  "reset-link",
];

/** Invite a new team member. */
export async function POST(req: Request) {
  const parsed = await readJson(req);
  if (!parsed.ok) return parsed.res;
  const session = await sessionWith("staff", "edit");
  if (!session) return fail("You don't have access to staff settings.", 403);
  if (!(await hasRecentAuth(session.id))) return fail("recheck", 428);
  const b = parsed.body;
  const result = await inviteStaff(session, {
    name: str(b.name, 80),
    email: str(b.email, 254),
    phone: str(b.phone, 30),
    role: str(b.role, 20),
  });
  if (!result.ok) return fail(result.message, result.status);
  return NextResponse.json({
    ok: true,
    link: result.link,
    emailed: result.emailed,
    whatsapp: result.whatsapp,
  });
}

/** Change role, reset second step, sign out all devices, disable now, etc. */
export async function PATCH(req: Request) {
  const parsed = await readJson(req);
  if (!parsed.ok) return parsed.res;
  const session = await sessionWith("staff", "edit");
  if (!session) return fail("You don't have access to staff settings.", 403);
  const action = str(parsed.body.action, 20) as TeamAction;
  if (!actions.includes(action)) return fail("Unknown action.", 400);
  // "Disable access now" must never wait on a password prompt; everything
  // else that changes access asks for the password again.
  if (action !== "disable" && !(await hasRecentAuth(session.id))) return fail("recheck", 428);
  const result = await teamAction(session, str(parsed.body.id, 60), action, str(parsed.body.role, 20));
  if (!result.ok) return fail(result.message, result.status);
  return NextResponse.json({ ok: true, link: result.link, emailed: result.emailed, whatsapp: result.whatsapp });
}
