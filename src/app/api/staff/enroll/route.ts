import { NextResponse } from "next/server";
import { finishEnrollment } from "@/lib/staff/flow";
import { fail, readJson, str } from "@/lib/staff/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const parsed = await readJson(req);
  if (!parsed.ok) return parsed.res;
  const result = await finishEnrollment(str(parsed.body.code, 12));
  if (!result.ok) return fail(result.message, result.status);
  return NextResponse.json({ ok: true, backupCodes: result.backupCodes, next: result.next });
}
