import { NextResponse } from "next/server";
import { audit, sessionWith } from "@/lib/auth";
import { getOrderByReference, getSubmission } from "@/lib/db";
import { createReviewRequest, replyToReview, reviewServices, setHidden, type ReviewService } from "@/lib/reviews";
import { site, waLink } from "@/lib/site";
import { normalizeGhanaPhone } from "@/lib/contact";
import { fail, readJson, str } from "@/lib/staff/http";

export const runtime = "nodejs";

/**
 * Staff actions on reviews: ask a customer for one (only for a finished job or
 * a delivered order), reply in public, or hide one that is abusive or shows
 * private details.
 */
export async function POST(req: Request) {
  const parsed = await readJson(req);
  if (!parsed.ok) return parsed.res;
  const body = parsed.body;
  const action = str(body.action, 20);

  if (action === "request") {
    const session = await sessionWith("customers", "edit");
    if (!session) return fail("You don't have access to ask for reviews.", 403);
    const kind = body.kind === "order" ? "order" : "job";
    let phone = "";
    let name = "";
    let ref = "";
    let service: ReviewService = "home";
    if (kind === "order") {
      const order = await getOrderByReference(str(body.ref, 60));
      if (!order) return fail("Order not found.", 404);
      if (order.status !== "delivered") return fail("Ask for a review once the order is delivered.", 409);
      ({ phone, name, reference: ref } = order);
      service = "shop";
    } else {
      const job = await getSubmission(str(body.ref, 80));
      if (!job) return fail("Job not found.", 404);
      if (job.status !== "completed" && job.status !== "paid") return fail("Ask for a review once the job is done.", 409);
      phone = job.phone;
      name = job.name;
      ref = job.id;
      const s = str(body.service, 20);
      service = (reviewServices.some((x) => x.id === s) ? s : "home") as ReviewService;
    }
    const result = await createReviewRequest({ kind, ref, service });
    if ("error" in result) return fail(result.error, 409);
    const link = `${site.url}/review/${result.token}`;
    const first = name.split(" ")[0] || "there";
    const message = `Hello ${first}, thank you for choosing EELS. How did we do? Your honest review takes one minute: ${link}`;
    await audit({ id: session.id, name: session.name }, "Review requested", `${kind} ${ref}`);
    const digits = (normalizeGhanaPhone(phone) ?? phone).replace(/[^\d]/g, "");
    return NextResponse.json({ ok: true, link, whatsapp: digits ? waLink(message, digits) : null, message });
  }

  const session = await sessionWith("customers", "full");
  if (!session) return fail("Only the Owner or a Manager can reply to or hide reviews.", 403);
  const id = str(body.id, 60);
  if (action === "reply") {
    const reply = str(body.reply, 1000).trim();
    if (!(await replyToReview(id, reply))) return fail("Review not found.", 404);
    await audit({ id: session.id, name: session.name }, "Review reply", id);
    return NextResponse.json({ ok: true });
  }
  if (action === "hide" || action === "show") {
    const reason = str(body.reason, 200).trim();
    if (action === "hide" && !reason) return fail("Say why it is hidden: abusive words or private details.", 400);
    if (!(await setHidden(id, action === "hide", reason || null))) return fail("Review not found.", 404);
    await audit({ id: session.id, name: session.name }, action === "hide" ? "Review hidden" : "Review shown again", `${id} ${reason}`);
    return NextResponse.json({ ok: true });
  }
  return fail("Unknown action.", 400);
}
