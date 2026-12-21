import { NextResponse } from "next/server";
import { completeSecondStep } from "@/lib/staff/flow";
import { fail, readJson, str } from "@/lib/staff/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const parsed = await readJson(req);
  if (!parsed.ok) return parsed.res;
  const code = str(parsed.body.code, 20).trim();
  if (!code) return fail("Enter the 6-digit code or a backup code.", 422);
  const result = await completeSecondStep(code);
  if (!result.ok) return fail(result.message, result.status);
  return NextResponse.json({ ok: true, next: result.next });
}
