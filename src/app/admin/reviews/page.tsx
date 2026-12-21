import type { Metadata } from "next";
import { AdminBar } from "@/components/admin/AdminBar";
import { ReviewsManager, type AskRow, type ReviewRow } from "@/components/admin/ReviewsManager";
import { requirePermission } from "@/lib/auth";
import { listOrders, listSubmissions } from "@/lib/db";
import { listReviews, reviewServices, summarize, type ReviewService } from "@/lib/reviews";
import { can } from "@/lib/staff/roles";

export const metadata: Metadata = { title: "Reviews", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const serviceFor: Record<string, ReviewService> = {
  "home-electrical": "home",
  "commercial-industrial": "commercial",
  "projects-contracts": "commercial",
  "solar-backup": "solar",
  "testing-safety": "testing",
  emergency: "emergency",
};

export default async function AdminReviewsPage() {
  const session = await requirePermission("customers", "edit");
  const [reviews, jobs, orders] = await Promise.all([
    listReviews(),
    listSubmissions({ limit: 300 }),
    listOrders({ limit: 300 }),
  ]);
  const asked = new Set(reviews.map((r) => `${r.kind}:${r.ref}`));
  const label = (s: ReviewService) => reviewServices.find((x) => x.id === s)?.label ?? s;

  const ask: AskRow[] = [
    ...jobs
      .filter((j) => (j.status === "completed" || j.status === "paid") && !asked.has(`job:${j.id}`))
      .map((j) => ({
        kind: "job" as const,
        ref: j.id,
        display: j.ref,
        name: j.name,
        service: serviceFor[j.serviceCategory] ?? "home",
        when: j.updatedAt,
      })),
    ...orders
      .filter((o) => o.status === "delivered" && !asked.has(`order:${o.reference}`))
      .map((o) => ({ kind: "order" as const, ref: o.reference, display: o.reference, name: o.name, service: "shop" as const, when: o.updatedAt })),
  ]
    .sort((a, b) => b.when.localeCompare(a.when))
    .slice(0, 50);

  const rows: ReviewRow[] = reviews.map((r) => ({
    id: r.id,
    kind: r.kind,
    ref: r.ref,
    service: label(r.service),
    status: r.status,
    requestedAt: r.requestedAt,
    submittedAt: r.submittedAt,
    name: r.name,
    area: r.area,
    overall: r.overall,
    text: r.text,
    reply: r.reply,
    hideReason: r.hideReason,
  }));
  const published = reviews.filter((r) => r.status === "published");
  const { count, average } = summarize(published);
  const waiting = reviews.filter((r) => r.status === "requested").length;
  const needReply = published.filter((r) => !r.reply && (r.overall ?? 5) <= 3).length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <AdminBar session={session} current="/admin/reviews" />
      <h1 className="mt-6 font-display text-2xl font-extrabold text-white sm:text-3xl">Reviews</h1>
      <p className="mt-2 max-w-3xl text-sm text-mist-400">
        Ask for a review only after a job is finished or an order is delivered. Every genuine review shows on the public
        reviews page. Reply to low ratings within a day. Hide a review only if it has abusive words or private details,
        and say why.
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-4">
        {[
          { label: "Average rating", value: average?.toFixed(1) ?? "–" },
          { label: "Published", value: String(count) },
          { label: "Asked, not answered", value: String(waiting) },
          { label: "Low ratings to reply to", value: String(needReply) },
        ].map((c) => (
          <div key={c.label} className="rounded-2xl border border-white/10 bg-ink-900/60 p-4">
            <p className="text-xs uppercase tracking-wider text-mist-400">{c.label}</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-white">{c.value}</p>
          </div>
        ))}
      </div>
      <ReviewsManager ask={ask} rows={rows} canModerate={can(session.role, "customers", "full")} serviceLabels={Object.fromEntries(reviewServices.map((s) => [s.id, s.label]))} />
    </div>
  );
}
