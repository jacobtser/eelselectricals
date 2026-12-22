import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { requirePermission } from "@/lib/auth";
import { listSubmissions } from "@/lib/db";
import { effectiveStage, listJobs, scorecard, stageIndex, type JobFile } from "@/lib/jobs";
import { listReviews, summarize } from "@/lib/reviews";
import { listStaff } from "@/lib/staff/store";
import { getServiceGroup } from "@/lib/site";
import type { SubmissionRecord } from "@/lib/types";
import { AdminBar } from "@/components/admin/AdminBar";
import { AssignSelect } from "@/components/admin/AssignSelect";

export const metadata: Metadata = { title: "Dispatch board", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const columns = ["New requests", "Quote sent", "Scheduled", "In progress", "Testing", "Done"] as const;

function columnFor(sub: SubmissionRecord, job: JobFile | null): number {
  const stage = effectiveStage(sub, job);
  if (stage < 0) return -1;
  if (stage <= stageIndex("reviewed")) return job?.quote.sentAt || sub.status === "quoted" ? 1 : 0;
  if (stage <= stageIndex("on_the_way")) return 2;
  if (stage === stageIndex("in_progress")) return 3;
  if (stage === stageIndex("testing")) return 4;
  return 5;
}

/**
 * Service dispatch board (Services blueprint step 7). Every request is a job
 * card moving across six columns; urgent jobs are red and jump the queue.
 */
export default async function DispatchPage() {
  const session = await requirePermission("quotes", "edit");
  const [subs, jobs, staff, reviews] = await Promise.all([
    listSubmissions({ limit: 1000 }),
    listJobs(),
    listStaff(),
    listReviews({ publishedOnly: true }),
  ]);
  const jobById = new Map(jobs.map((j) => [j.submissionId, j]));
  const services = subs.filter((s) => s.type !== "contact" && s.status !== "cancelled");
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0); // Ghana time is GMT
  const weekAgo = today.getTime() - 7 * 864e5;

  const board: SubmissionRecord[][] = columns.map(() => []);
  for (const s of services) {
    const col = columnFor(s, jobById.get(s.id) ?? null);
    // Done jobs leave the board after a week.
    if (col === 5 && Date.parse(s.updatedAt) < weekAgo) continue;
    if (col >= 0) board[col].push(s);
  }
  for (const list of board) {
    list.sort((a, b) => Number(b.urgency === "emergency") - Number(a.urgency === "emergency") || a.createdAt.localeCompare(b.createdAt));
  }

  const kpi = scorecard(subs, jobs, today.toISOString());
  const rating = summarize(reviews.filter((r) => r.kind === "job"));
  const people = staff.filter((p) => p.status === "active" && ["technician", "manager", "owner"].includes(p.role));
  const technicians = staff.filter((p) => p.status === "active" && p.role === "technician");
  const nameOf = new Map(staff.map((p) => [p.id, p.name]));

  const techStatus = technicians.map((t) => {
    const mine = services.filter((s) => s.assignedTo === t.id).map((s) => ({ s, stage: effectiveStage(s, jobById.get(s.id) ?? null) }));
    const working = mine.find((m) => m.stage === stageIndex("in_progress") || m.stage === stageIndex("testing"));
    const travelling = mine.find((m) => m.stage === stageIndex("on_the_way"));
    const open = mine.filter((m) => m.stage < stageIndex("handover")).length;
    const status = working
      ? `On job${working.s.city ? `: ${working.s.city}` : ""}`
      : travelling
        ? "Travelling"
        : "Available";
    return { t, status, open };
  });

  const stat = (value: string, title: string) => (
    <div className="rounded-2xl border border-white/10 bg-ink-900/60 p-4">
      <p className="text-xs uppercase tracking-wide text-mist-400">{title}</p>
      <p className="mt-1 font-display text-2xl font-extrabold text-white">{value}</p>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8">
      <AdminBar session={session} current="/admin/dispatch" />
      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="font-display text-2xl font-extrabold text-white">Service dispatch board</h1>
        <Link href="/admin" className="link-accent text-sm">
          All requests and new call
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stat(kpi.replyMinutes != null ? `${kpi.replyMinutes} min` : "-- min", "Reply time today")}
        {stat(kpi.onTimePercent != null ? `${kpi.onTimePercent}%` : "--%", "On-time arrivals")}
        {stat(kpi.firstVisitPercent != null ? `${kpi.firstVisitPercent}%` : "--%", "Fixed first visit")}
        {stat(rating.average != null ? rating.average.toFixed(1) : "-.-", "Avg rating (jobs)")}
      </div>
      <p className="mt-2 text-xs text-mist-500">
        These numbers feed the public Proof Scorecard once at least ten jobs have been handed over. Arrival counts from the &ldquo;Work in progress&rdquo; tap.
      </p>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_260px]">
        <div className="-mx-4 overflow-x-auto px-4 pb-2">
          <div className="grid min-w-[1050px] grid-cols-6 gap-3">
            {columns.map((title, c) => (
              <section key={title} aria-labelledby={`col-${c}`} className="rounded-2xl border border-white/10 bg-ink-950/50 p-3">
                <h2 id={`col-${c}`} className="flex items-center justify-between text-sm font-bold text-white">
                  {title} <span className="text-xs font-normal text-mist-400">{board[c].length}</span>
                </h2>
                <ul className="mt-3 space-y-2">
                  {board[c].slice(0, 30).map((s) => {
                    const urgent = s.urgency === "emergency";
                    return (
                      <li key={s.id} className={clsx("rounded-xl border p-3", urgent ? "border-red-400/50 bg-red-500/10" : "border-white/10 bg-ink-900/70")}>
                        <Link href={`/admin/jobs/${s.id}`} className="block">
                          <span className="font-mono text-[11px] text-accent-300">{s.ref}</span>
                          <span className="mt-0.5 block text-sm font-semibold leading-snug text-white">
                            {s.service || getServiceGroup(s.serviceCategory)?.short || "Request"}
                          </span>
                          <span className="block text-xs text-mist-400">{s.city || s.address || "No area yet"}</span>
                        </Link>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className={clsx("pill text-[10px]", urgent ? "bg-red-500/20 text-red-200" : "bg-white/5 text-mist-300")}>
                            {urgent ? "Urgent" : "Normal"}
                          </span>
                          {s.assignedTo && <span className="truncate text-[11px] text-mist-400">{nameOf.get(s.assignedTo)}</span>}
                        </div>
                        {c < 5 && (
                          <div className="mt-2">
                            <AssignSelect id={s.id} value={s.assignedTo ?? null} people={people.map((p) => ({ id: p.id, name: p.name }))} label={`Who handles ${s.ref}`} />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {board[c].length === 0 && <p className="mt-3 text-xs text-mist-500">Nothing here.</p>}
              </section>
            ))}
          </div>
        </div>

        <aside className="rounded-2xl border border-white/10 bg-ink-900/60 p-4">
          <h2 className="text-sm font-bold text-white">Technicians today</h2>
          {techStatus.length === 0 ? (
            <p className="mt-3 text-xs text-mist-400">
              No technician accounts yet. Invite them from{" "}
              <Link href="/admin/team" className="link-accent">
                Team
              </Link>
              .
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {techStatus.map(({ t, status, open }) => (
                <li key={t.id} className="text-sm">
                  <span className="block font-semibold text-white">{t.name}</span>
                  <span className={clsx("text-xs", status === "Available" ? "text-emerald-300" : status === "Travelling" ? "text-amber-300" : "text-accent-300")}>
                    {status}
                  </span>
                  <span className="text-xs text-mist-500"> · {open} open</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-xs text-mist-500">
            Each card&apos;s job file has Navigate, Call and Chat. Urgent jobs are red and sit at the top of every column.
          </p>
        </aside>
      </div>
    </div>
  );
}
