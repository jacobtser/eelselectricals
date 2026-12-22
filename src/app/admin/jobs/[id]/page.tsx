import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { getSubmission } from "@/lib/db";
import { emptyJob, getJob, handoverPath, jobTrackerPath } from "@/lib/jobs";
import { can } from "@/lib/staff/roles";
import { getServiceGroup, site } from "@/lib/site";
import { submissionStatusLabels } from "@/lib/types";
import { AdminBar } from "@/components/admin/AdminBar";
import { JobFileEditor } from "@/components/admin/JobFileEditor";
import { MapPinIcon, PhoneIcon, WhatsAppIcon } from "@/components/Icons";

export const metadata: Metadata = { title: "Job file", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** One job, start to finish: stage, quote, photos, tests, handover (Services blueprint). */
export default async function JobFilePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("quotes", "own");
  const { id } = await params;
  const sub = await getSubmission(id);
  if (!sub) redirect("/admin");
  const editsAll = can(session.role, "quotes", "edit");
  if (!editsAll && sub.assignedTo !== session.id) redirect("/admin/jobs");

  const job = (await getJob(sub.id)) ?? emptyJob(sub);
  // Absolute, so the link works when sent to the customer on WhatsApp.
  const tracker = jobTrackerPath(sub.ref);
  const place = [sub.address, sub.city].filter(Boolean).join(", ");
  const mapHref =
    sub.latitude != null && sub.longitude != null
      ? `https://www.google.com/maps/dir/?api=1&destination=${sub.latitude},${sub.longitude}`
      : place
        ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`
        : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <AdminBar session={session} current={editsAll ? "/admin/dispatch" : "/admin/jobs"} />
      <Link href={editsAll ? "/admin/dispatch" : "/admin/jobs"} className="link-accent mt-6 inline-flex text-sm">
        ← Back
      </Link>

      <header className="mt-3 rounded-2xl border border-white/10 bg-ink-900/60 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-sm text-accent-300">{sub.ref}</p>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-white">
              {sub.service || getServiceGroup(sub.serviceCategory)?.title || "Request"}
            </h1>
            <p className="mt-1 text-sm text-mist-300">
              {sub.name} · {place || "No address yet"}
            </p>
            {sub.preferredDate && (
              <p className="mt-1 text-sm text-mist-400">
                Booked window: {sub.preferredDate} {sub.preferredTime ?? ""}
              </p>
            )}
          </div>
          <div className="text-right">
            <span className="pill bg-white/5 text-mist-200 ring-1 ring-white/10">{submissionStatusLabels[sub.status]}</span>
            {sub.urgency === "emergency" && <span className="pill mt-2 block bg-red-500/15 text-red-200 ring-1 ring-red-400/30">Urgent</span>}
          </div>
        </div>
        <p className="mt-4 whitespace-pre-line text-sm text-mist-200">{sub.details}</p>
        {sub.voiceNote && (
          <div className="mt-3">
            <p className="text-xs uppercase tracking-wide text-mist-400">Voice note</p>
            <audio controls src={sub.voiceNote} className="mt-1 w-full max-w-md" />
          </div>
        )}
        {sub.photos && sub.photos.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {sub.photos.map((url) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="Customer photo" className="h-20 w-20 rounded-lg object-cover" />
                </a>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {mapHref ? (
            <a href={mapHref} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
              <MapPinIcon className="h-4 w-4" /> Navigate
            </a>
          ) : (
            <span className="btn btn-secondary btn-sm opacity-50">No map</span>
          )}
          <a href={`tel:${sub.phone.replace(/\s/g, "")}`} className="btn btn-secondary btn-sm">
            <PhoneIcon className="h-4 w-4" /> Call
          </a>
          <a href={`https://wa.me/${sub.phone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
            <WhatsAppIcon className="h-4 w-4" /> Chat
          </a>
        </div>
      </header>

      <div className="mt-5">
        <JobFileEditor
          submissionId={sub.id}
          initial={job}
          canPrice={editsAll}
          trackerUrl={tracker ? `${site.url}${tracker}` : null}
          handoverUrl={handoverPath(sub.ref)}
          customerPhone={sub.phone}
          customerName={sub.name}
        />
      </div>
    </div>
  );
}
