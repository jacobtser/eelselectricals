import { NextResponse } from "next/server";
import { trackRequestSchema, firstError } from "@/lib/validation";
import { getSubmissionByRef } from "@/lib/db";
import { phoneKey, stageForStatus } from "@/lib/contact";
import { clientIp, createRateLimiter, isSameOrigin } from "@/lib/security";

export const runtime = "nodejs";

/* Guessing guard: 10 look-ups per 10 minutes per internet address. */
const limited = createRateLimiter(10 * 60_000, 10);

const NOT_FOUND =
  "We couldn't find a request with that reference and phone number. Check both, or contact us.";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, message: "Forbidden." }, { status: 403 });
  }
  if (limited(clientIp(req))) {
    return NextResponse.json(
      { ok: false, message: "Too many look-ups. Please wait a few minutes and try again." },
      { status: 429 },
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = trackRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, message: firstError(parsed.error.issues) },
      { status: 422 },
    );
  }

  const record = await getSubmissionByRef(parsed.data.ref);
  // The phone number must match too, so a reference alone reveals nothing.
  // The same message is returned either way.
  if (!record || phoneKey(record.phone) !== phoneKey(parsed.data.phone)) {
    return NextResponse.json({ ok: false, message: NOT_FOUND }, { status: 404 });
  }

  const stage = stageForStatus(record.status);
  return NextResponse.json(
    {
      ok: true,
      result: {
        ref: record.ref,
        stageIndex: stage.index,
        stage: stage.label,
        note: stage.note ?? null,
        updatedAt: record.updatedAt,
        solar: record.serviceCategory === "solar-backup",
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
