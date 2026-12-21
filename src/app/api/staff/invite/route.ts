import { NextResponse } from "next/server";
import { acceptInvite } from "@/lib/staff/team";
import { fail, readJson, str } from "@/lib/staff/http";

export const runtime = "nodejs";

/** A new team member accepts their invite and sets a password. */
export async function POST(req: Request) {
  const parsed = await readJson(req);
  if (!parsed.ok) return parsed.res;
  const result = await acceptInvite({
    token: str(parsed.body.token, 100),
    password: str(parsed.body.password, 200),
    acceptRules: parsed.body.acceptRules === true,
  });
  if (!result.ok) return fail(result.message, result.status);
  return NextResponse.json({ ok: true, next: result.next });
}
