import { NextResponse } from "next/server";
import { trackRequestSchema, firstError } from "@/lib/validation";
import { getOrderByReference, getSubmissionByRef } from "@/lib/db";
import { orderStatusLabels } from "@/lib/types";
import { phoneKey, stageForStatus } from "@/lib/contact";
import { clientIp, createRateLimiter, isSameOrigin } from "@/lib/security";
import { jobTrackerPath } from "@/lib/jobs";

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
  if (!record) {
    // Shop orders share the PF- reference style, so try them next.
    const order = await getOrderByReference(parsed.data.ref.toUpperCase()).catch(() => null);
    if (order && phoneKey(order.phone) === phoneKey(parsed.data.phone)) {
      const pickup = order.fulfilment === "pickup";
      const steps = ["Paid", "Packing", pickup ? "Ready for pickup" : "On its way", pickup ? "Collected" : "Delivered"];
      const index: Record<string, number> = {
        paid: 0,
        packing: 1,
        out_for_delivery: 2,
        ready_for_pickup: 2,
        delivered: 3,
      };
      const notes: Record<string, string> = {
        pending: "We haven't received your payment yet. If you paid, it can take a few minutes to show.",
        failed: "The payment didn't go through. You can try again from your cart or contact us.",
        cancelled: "This order was cancelled. Contact us if you have questions about a refund.",
        refunded: "Your refund has been sent. It can take a few days to show.",
      };
      return NextResponse.json(
        {
          ok: true,
          result: {
            ref: order.reference,
            stageIndex: index[order.status] ?? -1,
            stage: orderStatusLabels[order.status] ?? order.status,
            note: notes[order.status] ?? null,
            updatedAt: order.updatedAt,
            solar: false,
            steps,
          },
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
  }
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
        // Service requests (not plain questions) open the live job tracker.
        jobUrl: record.type === "contact" ? null : jobTrackerPath(record.ref),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
