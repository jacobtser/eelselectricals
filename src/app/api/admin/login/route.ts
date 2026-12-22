import { NextResponse } from "next/server";
import { isAuthConfigured } from "@/lib/auth";
import { signInWithPassword } from "@/lib/staff/flow";
import { fail, readJson, str } from "@/lib/staff/http";
import { clientIp, createRateLimiter } from "@/lib/security";

export const runtime = "nodejs";

/* Guessing guard per internet address, on top of the per-account lockout. */
const rateLimited = createRateLimiter(15 * 60_000, 20);

export async function POST(req: Request) {
  const parsed = await readJson(req);
  if (!parsed.ok) return parsed.res;
  if (rateLimited(clientIp(req))) {
    return fail("Too many sign-in attempts from this connection. Please wait 15 minutes.", 429);
  }
  if (!isAuthConfigured()) {
    return fail("The team portal is not set up yet. AUTH_SECRET is missing.", 503);
  }
  const email = str(parsed.body.email, 254) || str(parsed.body.username, 254);
  const password = str(parsed.body.password, 200);
  if (!email || !password) return fail("Enter your username or work email and password.", 422);

  const result = await signInWithPassword({ email, password, trust: parsed.body.trust === true });
  if (!result.ok) return fail(result.message, result.status);
  return NextResponse.json({ ok: true, next: result.next });
}
