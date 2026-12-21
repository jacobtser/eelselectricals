import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { PageHero } from "@/components/PageHero";
import { Stars } from "@/components/reviews/Stars";
import { listReviews, ratingAspects, reviewServices, summarize, toPublic } from "@/lib/reviews";

export const metadata: Metadata = {
  title: "Customer reviews",
  description: "Reviews from EELS customers after a finished job or a delivered order. Every genuine review is shown, good or bad.",
  alternates: { canonical: "/reviews" },
};
export const revalidate = 120;

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const sp = await searchParams;
  const all = (await listReviews({ publishedOnly: true }).catch(() => [])).map(toPublic);
  const service = reviewServices.find((s) => s.id === sp.service)?.id;
  const shown = service ? all.filter((r) => r.service === service) : all;
  const { count, average } = summarize(shown);
  const aspectAverages = ratingAspects.map((a) => {
    const vals = shown.map((r) => r.aspects[a.id]).filter((n): n is number => typeof n === "number");
    return { ...a, avg: vals.length ? Math.round((vals.reduce((x, y) => x + y, 0) / vals.length) * 10) / 10 : null };
  });
  const used = new Set(all.map((r) => r.service));

  return (
    <>
      <PageHero
        eyebrow="Reviews"
        title="What our customers say"
        lede="We ask for a review only after a job is finished or an order is delivered, and we show every genuine review, good or bad."
      />
      <section className="shell section">
        {all.length === 0 ? (
          <div className="card card-p6 sm:card-p8 max-w-2xl">
            <p className="text-mist-300">
              Reviews will appear here as customers send them. Had a job done by EELS?{" "}
              <Link href="/contact" className="link-accent">
                Ask us for your review link
              </Link>
              .
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-8">
              <div>
                <p className="font-display text-5xl font-extrabold text-white">{average?.toFixed(1) ?? "–"}</p>
                <Stars value={average ?? 0} className="mt-1" />
                <p className="mt-1 text-sm text-mist-400">
                  {count} review{count === 1 ? "" : "s"}
                </p>
              </div>
              <dl className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm">
                {aspectAverages.map((a) => (
                  <div key={a.id} className="flex justify-between gap-4">
                    <dt className="text-mist-400">{a.label}</dt>
                    <dd className="font-semibold text-white">{a.avg ?? "–"}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <nav aria-label="Filter by service" className="mt-6 flex flex-wrap gap-2">
              <Link href="/reviews" className={clsx("rounded-full px-3 py-1.5 text-xs font-semibold ring-1", !service ? "bg-volt-400 text-ink-950 ring-volt-400" : "text-mist-300 ring-white/15")}>
                All
              </Link>
              {reviewServices
                .filter((s) => used.has(s.id))
                .map((s) => (
                  <Link
                    key={s.id}
                    href={`/reviews?service=${s.id}`}
                    className={clsx("rounded-full px-3 py-1.5 text-xs font-semibold ring-1", service === s.id ? "bg-volt-400 text-ink-950 ring-volt-400" : "text-mist-300 ring-white/15")}
                  >
                    {s.label}
                  </Link>
                ))}
            </nav>
            <ul className="mt-6 grid gap-4 md:grid-cols-2">
              {shown.map((r) => (
                <li key={r.id} className="card card-p6">
                  <div className="flex items-center justify-between gap-3">
                    <Stars value={r.overall ?? 0} />
                    <span className="text-xs text-mist-400">
                      {r.submittedAt ? new Date(r.submittedAt).toLocaleDateString("en-GB", { dateStyle: "medium" }) : ""}
                    </span>
                  </div>
                  {r.text && <p className="mt-3 whitespace-pre-line text-mist-100">{r.text}</p>}
                  <p className="mt-3 text-sm text-mist-400">
                    {r.name}
                    {r.area ? `, ${r.area}` : ""} · {reviewServices.find((s) => s.id === r.service)?.label}
                  </p>
                  {r.reply && (
                    <div className="mt-3 rounded-xl bg-white/5 p-3 text-sm">
                      <p className="font-semibold text-white">Reply from EELS</p>
                      <p className="mt-1 whitespace-pre-line text-mist-200">{r.reply}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
}
