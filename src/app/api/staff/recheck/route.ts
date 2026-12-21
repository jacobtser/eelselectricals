import { NextResponse } from "next/server";
import { audit, getSession, markRecentAuth } from "@/lib/auth";
import { getStaff } from "@/lib/staff/store";
import { verifyPassword } from "@/lib/staff/crypto";
import { fail, readJson, str } from "@/lib/staff/http";

export const runtime = "nodejs";

/** Password again before exports, staff changes and other sensitive actions. */
export async function POST(req: Request) {
  const parsed = await readJson(req);
  if (!parsed.ok) return parsed.res;
  const session = await getSession();
  if (!session) return fail("Please sign in again.", 401);
  const user = await getStaff(session.id);
  if (!user || !(await verifyPassword(str(parsed.body.password, 200), user.passwordHash))) {
    await audit(session, "Password re-check failed");
    return fail("That password is not right.", 401);
  }
  await markRecentAuth(session.id);
  return NextResponse.json({ ok: true });
}
