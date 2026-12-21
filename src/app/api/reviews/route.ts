import { NextResponse } from "next/server";
import { clientIp, createRateLimiter, isSameOrigin } from "@/lib/security";
import { ratingAspects, submitReview, type Aspect } from "@/lib/reviews";

export const runtime = "nodejs";

const limited = createRateLimiter(10 * 60_000, 10);

const rating = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
};

/** A customer sends the review they were invited to write. */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ ok: false, message: "Forbidden." }, { status: 403 });
  if (limited(clientIp(req))) {
    return NextResponse.json({ ok: false, message: "Too many tries. Please wait a few minutes." }, { status: 429 });
  }
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ ok: false, message: "Invalid request." }, { status: 400 });

  const token = typeof body.token === "string" ? body.token : "";
  const overall = rating(body.overall);
  const name = typeof body.name === "string" ? body.name.trim().split(/\s+/)[0].slice(0, 40) : "";
  const area = typeof body.area === "string" ? body.area.trim().slice(0, 60) : "";
  const text = typeof body.text === "string" ? body.text.trim().slice(0, 2000) : "";
  if (!overall) return NextResponse.json({ ok: false, message: "Please choose an overall star rating." }, { status: 422 });
  if (!name) return NextResponse.json({ ok: false, message: "Please add your first name." }, { status: 422 });

  const aspects: Partial<Record<Aspect, number>> = {};
  const rawAspects = (body.aspects ?? {}) as Record<string, unknown>;
  for (const a of ratingAspects) {
    const r = rating(rawAspects[a.id]);
    if (r) aspects[a.id] = r;
  }

  const result = await submitReview(token, { name, area, overall, aspects, text });
  if (result === "invalid") return NextResponse.json({ ok: false, message: "This review link isn't valid." }, { status: 404 });
  if (result === "used") return NextResponse.json({ ok: false, message: "This review has already been sent. Thank you!" }, { status: 409 });
  return NextResponse.json({ ok: true });
}
