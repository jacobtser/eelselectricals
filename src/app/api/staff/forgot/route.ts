import { NextResponse } from "next/server";
import { requestPasswordReset } from "@/lib/staff/team";
import { readJson, str } from "@/lib/staff/http";
import { createRateLimiter } from "@/lib/security";

export const runtime = "nodejs";

const perEmail = createRateLimiter(60 * 60_000, 3);

/** Same reply for every email address, so outsiders can't tell who works here. */
export async function POST(req: Request) {
  const parsed = await readJson(req);
  if (!parsed.ok) return parsed.res;
  const email = str(parsed.body.email, 254).trim().toLowerCase();
  if (email && !perEmail(email)) await requestPasswordReset(email);
  return NextResponse.json({
    ok: true,
    message:
      "If that email belongs to a team account, a reset link is on its way. It works once and expires in 15 minutes.",
  });
}
