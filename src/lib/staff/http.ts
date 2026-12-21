import { NextResponse } from "next/server";
import { clientIp, createRateLimiter, isSameOrigin } from "../security";

/* Shared guard for team-portal API routes: same-site requests only, a burst
   limit per internet address, and JSON bodies. */
const burst = createRateLimiter(60_000, 60);

export async function readJson(req: Request): Promise<
  { ok: true; body: Record<string, unknown> } | { ok: false; res: NextResponse }
> {
  if (!isSameOrigin(req)) {
    return { ok: false, res: NextResponse.json({ ok: false, message: "Forbidden." }, { status: 403 }) };
  }
  if (burst(clientIp(req))) {
    return {
      ok: false,
      res: NextResponse.json({ ok: false, message: "Too many requests. Please wait a minute." }, { status: 429 }),
    };
  }
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return { ok: false, res: NextResponse.json({ ok: false, message: "Invalid request." }, { status: 400 }) };
  }
  return { ok: true, body };
}

export const str = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");

export function fail(message: string, status: number) {
  return NextResponse.json({ ok: false, message }, { status });
}
