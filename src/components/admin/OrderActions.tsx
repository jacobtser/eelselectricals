"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";

type Step = "packing" | "out_for_delivery" | "ready_for_pickup" | "delivered" | "cancelled" | "refunded";

const nextSteps: Record<string, Step[]> = {
  pending: ["cancelled"],
  failed: ["cancelled"],
  paid: ["packing", "cancelled", "refunded"],
  packing: ["out_for_delivery", "ready_for_pickup", "cancelled", "refunded"],
  out_for_delivery: ["delivered", "packing"],
  ready_for_pickup: ["delivered", "packing"],
  delivered: ["refunded"],
};

const labels: Record<Step, string> = {
  packing: "Start packing",
  out_for_delivery: "Out for delivery",
  ready_for_pickup: "Ready for pickup",
  delivered: "Mark delivered",
  cancelled: "Cancel order",
  refunded: "Mark refunded",
};

export function OrderActions({
  reference,
  status,
  fulfilment,
  canEdit,
  canCancel,
  canReview,
  customerWhatsApp,
}: {
  reference: string;
  status: string;
  fulfilment: string;
  canEdit: boolean;
  canCancel: boolean;
  canReview: boolean;
  customerWhatsApp: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [review, setReview] = useState<{ link: string; whatsapp: string | null } | null>(null);

  const steps = (nextSteps[status] ?? []).filter((s) => {
    if (s === "out_for_delivery" && fulfilment === "pickup") return false;
    if (s === "ready_for_pickup" && fulfilment !== "pickup") return false;
    if ((s === "cancelled" || s === "refunded") && !canCancel && status !== "pending" && status !== "failed") return false;
    return true;
  });

  async function move(step: Step) {
    if ((step === "cancelled" || step === "refunded") && !window.confirm(`${labels[step]} ${reference}? The customer is told by email.`)) return;
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, step }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) setNote({ tone: "bad", text: data.error ?? "Couldn't change the order." });
      else router.refresh();
    } catch {
      setNote({ tone: "bad", text: "Couldn't reach the server." });
    } finally {
      setBusy(false);
    }
  }

  async function askReview() {
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/admin/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request", kind: "order", ref: reference }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; link?: string; whatsapp?: string | null };
      if (!res.ok || !data.link) setNote({ tone: "bad", text: data.error ?? "Couldn't make a review link." });
      else setReview({ link: data.link, whatsapp: data.whatsapp ?? null });
    } catch {
      setNote({ tone: "bad", text: "Couldn't reach the server." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-white/10 p-4">
      {canEdit &&
        steps.map((s) => (
          <button
            key={s}
            type="button"
            disabled={busy}
            onClick={() => move(s)}
            className={clsx(
              "rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50",
              s === "cancelled" || s === "refunded"
                ? "text-red-200 ring-1 ring-red-400/30 hover:bg-red-500/10"
                : "bg-volt-400 text-ink-950 hover:bg-volt-300",
            )}
          >
            {labels[s]}
          </button>
        ))}
      {customerWhatsApp && (
        <a href={customerWhatsApp} target="_blank" rel="noreferrer" className="rounded-lg px-3 py-2 text-sm font-semibold text-emerald-200 ring-1 ring-emerald-400/30 hover:bg-emerald-500/10">
          WhatsApp the customer
        </a>
      )}
      {canReview && status === "delivered" && !review && (
        <button type="button" disabled={busy} onClick={askReview} className="rounded-lg px-3 py-2 text-sm font-semibold text-mist-100 ring-1 ring-white/15 hover:text-white disabled:opacity-50">
          Ask for a review
        </button>
      )}
      {review && (
        <span className="flex flex-wrap items-center gap-2 text-sm text-mist-300">
          Review link ready.
          {review.whatsapp && (
            <a href={review.whatsapp} target="_blank" rel="noreferrer" className="font-semibold text-emerald-300 hover:underline">
              Send it on WhatsApp
            </a>
          )}
          <button type="button" onClick={() => navigator.clipboard?.writeText(review.link)} className="font-semibold text-accent-300 hover:underline">
            Copy link
          </button>
        </span>
      )}
      {note && <span className={clsx("text-sm", note.tone === "bad" ? "text-red-300" : "text-emerald-300")}>{note.text}</span>}
    </div>
  );
}
