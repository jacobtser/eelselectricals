import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { listAssignedSubmissions } from "@/lib/db";
import { AdminBar } from "@/components/admin/AdminBar";
import { WelcomeTour } from "@/components/admin/WelcomeTour";
import { JobCard } from "@/components/admin/JobCard";

export const metadata: Metadata = { title: "My jobs", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Technician home: today's jobs in order, built for one thumb on a phone. */
export default async function JobsPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const session = await requireAdmin();
  const sp = await searchParams;
  const jobs = await listAssignedSubmissions(session.id);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <AdminBar session={session} current="/admin/jobs" />
      {sp.welcome && <WelcomeTour role={session.role} name={session.name} />}
      <div className="mt-6 flex items-baseline justify-between">
        <h1 className="font-display text-2xl font-extrabold text-white">My jobs</h1>
        <span className="text-sm text-mist-400">{jobs.length} open</span>
      </div>
      <ul className="mt-4 space-y-3">
        {jobs.map((j, i) => (
          <li key={j.id}>
            <JobCard job={j} next={i === 0} />
          </li>
        ))}
      </ul>
      {jobs.length === 0 && (
        <p className="mt-6 rounded-2xl border border-dashed border-white/15 p-8 text-center text-mist-400">
          No open jobs. Jobs your manager gives you will appear here.
        </p>
      )}
    </div>
  );
}
