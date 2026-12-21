import { NextResponse } from "next/server";
import { resetPassword } from "@/lib/staff/team";
import { fail, readJson, str } from "@/lib/staff/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const parsed = await readJson(req);
  if (!parsed.ok) return parsed.res;
  const result = await resetPassword({
    token: str(parsed.body.token, 100),
    password: str(parsed.body.password, 200),
  });
  if (!result.ok) return fail(result.message, result.status);
  return NextResponse.json({ ok: true, next: result.next });
}
