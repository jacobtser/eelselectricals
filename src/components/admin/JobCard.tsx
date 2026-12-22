"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import type { SubmissionRecord } from "@/lib/types";
import { MapPinIcon, PhoneIcon, WhatsAppIcon } from "@/components/Icons";

/** One job on the technician's phone: navigate, call, start, done. */
export function JobCard({ job, next }: { job: SubmissionRecord; next: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const place = [job.address, job.city].filter(Boolean).join(", ");
  const mapHref =
    job.latitude != null && job.longitude != null
      ? `https://www.google.com/maps/dir/?api=1&destination=${job.latitude},${job.longitude}`
      : place
        ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`
        : null;

  async function setStatus(status: "in_progress" | "completed") {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/submissions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: job.id, status }),
      });
      if (!res.ok) setError("Couldn't update. Check your connection and try again.");
      else router.refresh();
    } catch {
      setError("No connection. Try again when you have signal.");
    } finally {
      setBusy(false);
    }
  }

  const big = "flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-bold";
  return (
    <div className={clsx("rounded-2xl border p-4", next ? "border-volt-400/50 bg-volt-500/5" : "border-white/10 bg-ink-900/60")}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-bold text-white">{job.service || job.serviceCategory}</p>
          <p className="text-sm text-mist-300">{place || "No address yet"}</p>
          <p className="mt-1 text-xs text-mist-500">
            {job.ref} · {job.name}
            {job.preferredDate ? ` · ${job.preferredDate} ${job.preferredTime ?? ""}` : ""}
          </p>
        </div>
        <span className="pill bg-white/5 text-mist-200 ring-1 ring-white/10">
          {job.status === "in_progress" ? "Started" : next ? "Next" : "Later"}
        </span>
      </div>
      <p className="mt-3 line-clamp-3 text-sm text-mist-300">{job.details}</p>
      <Link href={`/admin/jobs/${job.id}`} className="link-accent mt-2 inline-flex text-sm">
        Open job file: photos, tests, handover
      </Link>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {mapHref ? (
          <a href={mapHref} target="_blank" rel="noopener noreferrer" className={clsx(big, "border border-white/15 text-white")}>
            <MapPinIcon className="h-4 w-4" /> Navigate
          </a>
        ) : (
          <span className={clsx(big, "border border-white/10 text-mist-500")}>No map</span>
        )}
        <a href={`tel:${job.phone.replace(/\s/g, "")}`} className={clsx(big, "border border-white/15 text-white")}>
          <PhoneIcon className="h-4 w-4" /> Call
        </a>
        <a
          href={`https://wa.me/${job.phone.replace(/\D/g, "")}`}
          target="_blank"
          rel="noopener noreferrer"
          className={clsx(big, "border border-white/15 text-white")}
        >
          <WhatsAppIcon className="h-4 w-4" /> Chat
        </a>
      </div>
      {job.status !== "in_progress" ? (
        <button type="button" disabled={busy} onClick={() => setStatus("in_progress")} className={clsx(big, "mt-2 w-full bg-volt-500 text-on-accent disabled:opacity-60")}>
          {busy ? "Saving…" : "Start job"}
        </button>
      ) : (
        <button type="button" disabled={busy} onClick={() => setStatus("completed")} className={clsx(big, "mt-2 w-full bg-emerald-500 text-[#04210f] disabled:opacity-60")}>
          {busy ? "Saving…" : "Mark done (tested and handed over)"}
        </button>
      )}
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
    </div>
  );
}
