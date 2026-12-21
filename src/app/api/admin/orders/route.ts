import { NextResponse } from "next/server";
import { audit, sessionWith } from "@/lib/auth";
import { getOrderByReference, orderSteps, setOrderStep, type OrderStep } from "@/lib/db";
import { sendMail } from "@/lib/email";
import { site } from "@/lib/site";
import { orderStatusLabels } from "@/lib/types";
import { fail, readJson, str } from "@/lib/staff/http";

export const runtime = "nodejs";

/** Which steps can follow which (flow C and F). */
const next: Record<string, OrderStep[]> = {
  pending: ["cancelled"],
  failed: ["cancelled"],
  paid: ["packing", "cancelled", "refunded"],
  packing: ["out_for_delivery", "ready_for_pickup", "cancelled", "refunded"],
  out_for_delivery: ["delivered", "packing"],
  ready_for_pickup: ["delivered", "packing"],
  delivered: ["refunded"],
  cancelled: [],
  refunded: [],
};

export async function POST(req: Request) {
  const parsed = await readJson(req);
  if (!parsed.ok) return parsed.res;
  const session = await sessionWith("orders", "edit");
  if (!session) return fail("You don't have access to change orders.", 403);

  const reference = str(parsed.body.reference, 60);
  const step = str(parsed.body.step, 40) as OrderStep;
  if (!(orderSteps as readonly string[]).includes(step)) return fail("Unknown step.", 400);
  const order = await getOrderByReference(reference);
  if (!order) return fail("Order not found.", 404);
  if (!(next[order.status] ?? []).includes(step)) {
    return fail(`An order that is "${orderStatusLabels[order.status] ?? order.status}" can't move to "${orderStatusLabels[step]}".`, 409);
  }
  if (step === "ready_for_pickup" && order.fulfilment !== "pickup") return fail("This order is for delivery, not pickup.", 409);
  if (step === "out_for_delivery" && order.fulfilment === "pickup") return fail("This order is for pickup, not delivery.", 409);
  if ((step === "refunded" || step === "cancelled") && !["owner", "manager"].includes(session.role) && order.status !== "pending" && order.status !== "failed") {
    return fail("Only the Owner or a Manager can cancel or refund a paid order.", 403);
  }

  const updated = await setOrderStep(reference, step);
  await audit({ id: session.id, name: session.name }, "Order step changed", `${reference}: ${order.status} → ${step}`);

  // Tell the customer (best effort; needs the email service and a verified sender).
  const lines: Partial<Record<OrderStep, string>> = {
    packing: "We're packing your order now.",
    out_for_delivery: "Your order is on its way.",
    ready_for_pickup: `Your order is ready for pickup at our ${site.location} workshop.`,
    delivered: "Your order has been delivered. Thank you for shopping with EELS.",
    cancelled: "Your order has been cancelled. If you paid, we'll be in touch about your refund.",
    refunded: "Your refund has been sent. It can take a few days to show.",
  };
  if (order.email && lines[step]) {
    await sendMail({
      to: order.email,
      subject: `Order ${reference}: ${orderStatusLabels[step]}`,
      text: `Hello ${order.name},\n\n${lines[step]}\n\nTrack your order any time at ${site.url}/track with ${reference} and your phone number.\n\nEELS Electrical`,
      html: `<p>Hello ${escapeHtml(order.name)},</p><p>${escapeHtml(lines[step]!)}</p><p>Track your order any time at <a href="${site.url}/track">${site.url}/track</a> with <strong>${reference}</strong> and your phone number.</p><p>EELS Electrical</p>`,
    }).catch(() => {});
  }
  return NextResponse.json({ ok: true, status: updated?.status ?? step });
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
