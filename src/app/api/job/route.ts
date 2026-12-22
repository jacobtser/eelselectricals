import { NextResponse } from "next/server";
import { getSubmissionByRef, updateStatus } from "@/lib/db";
import { alertOwner } from "@/lib/auth";
import { clientIp, createRateLimiter, isSameOrigin } from "@/lib/security";
import { checkSignature, effectiveStage, getJob, setStage, stageIndex, statusForStage, updateJob } from "@/lib/jobs";
import { getServiceDetail } from "@/lib/services";
import { createReviewRequest } from "@/lib/reviews";

export const runtime = "nodejs";

const limited = createRateLimiter(10 * 60_000, 30);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function reply(ok: boolean, message: string, status = ok ? 200 : 422, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ ok, message, ...extra }, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * What a customer can do from their private job link: approve the quote,
 * approve or decline extra work, send a note, sign the handover pack, and
 * rate the job once it is finished and paid.
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return reply(false, "Forbidden.", 403);
  if (limited(clientIp(req))) return reply(false, "Too many changes. Please wait a few minutes.", 429);

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const ref = str(body.ref, 40);
  if (!checkSignature(ref, str(body.k, 40))) return reply(false, "This link is not valid.", 404);
  const sub = await getSubmissionByRef(ref);
  if (!sub) return reply(false, "This link is not valid.", 404);
  const current = await getJob(sub.id);
  const name = str(body.name, 80);

  switch (body.action) {
    case "approve-quote": {
      if (!current?.quote.sentAt || current.quote.amount == null) return reply(false, "There is no quote to approve yet.");
      if (current.quote.approvedAt) return reply(true, "Already approved. Thank you.");
      if (name.length < 2) return reply(false, "Type your name to approve.");
      const job = await updateJob(sub, (j) => {
        j.quote.approvedAt = new Date().toISOString();
        j.quote.approvedName = name;
        if (stageIndex(j.stage) < stageIndex("quote_approved")) setStage(j, "quote_approved");
      });
      const next = statusForStage(sub.status, job.stage);
      if (next !== sub.status) await updateStatus(sub.id, next);
      await alertOwner(`Quote approved by the customer: ${sub.ref} (GHS ${current.quote.amount}). Schedule the visit.`);
      return reply(true, "Quote approved. We will confirm your visit time.");
    }
    case "extra": {
      const id = str(body.id, 60);
      const decision = body.decision === "approve" ? "approved" : body.decision === "decline" ? "declined" : null;
      const item = current?.extras.find((x) => x.id === id);
      if (!item || !decision) return reply(false, "That request was not found.");
      if (item.status !== "pending") return reply(true, "Already answered.");
      await updateJob(sub, (j) => {
        const x = j.extras.find((e) => e.id === id);
        if (x) {
          x.status = decision;
          x.decidedAt = new Date().toISOString();
        }
      });
      await alertOwner(`Extra work ${decision} by the customer on ${sub.ref}: ${item.text.slice(0, 80)}`);
      return reply(true, decision === "approved" ? "Approved. The technician can go ahead." : "Declined. Nothing extra will be done.");
    }
    case "note": {
      const text = str(body.text, 1000);
      if (text.length < 2) return reply(false, "Write your question or note first.");
      if ((current?.notes.filter((n) => n.from === "customer").length ?? 0) >= 30) {
        return reply(false, "Please call or WhatsApp us instead.");
      }
      await updateJob(sub, (j) => {
        j.notes.push({ from: "customer", name: sub.name, text, at: new Date().toISOString() });
      });
      await alertOwner(`Customer note on ${sub.ref}: ${text.slice(0, 120)}`);
      return reply(true, "Sent. The team will reply on WhatsApp or by phone.");
    }
    case "sign": {
      if (!current?.handover.issuedAt) return reply(false, "The handover pack is not ready yet.");
      if (current.handover.customerSignedAt) return reply(true, "Already signed. Thank you.");
      if (name.length < 2) return reply(false, "Type your name to sign.");
      await updateJob(sub, (j) => {
        j.handover.customerName = name;
        j.handover.customerSignedAt = new Date().toISOString();
      });
      return reply(true, "Signed. Keep this pack for your records.");
    }
    case "review": {
      // Rating opens only after the job is finished and paid, so reviews are real.
      if (effectiveStage(sub, current) < stageIndex("paid")) {
        return reply(false, "You can rate the job once it is finished and paid.");
      }
      const service = getServiceDetail(sub.serviceCategory)?.reviewService ?? "home";
      const made = await createReviewRequest({ kind: "job", ref: sub.ref, service });
      if ("error" in made) return reply(false, "This job already has a review. Thank you!");
      return reply(true, "Opening the review form…", 200, { url: `/review/${made.token}` });
    }
    default:
      return reply(false, "Unknown action.", 400);
  }
}
