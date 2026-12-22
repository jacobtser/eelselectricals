import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/lib/site";
import {
  carePlans,
  coreServices,
  extraServices,
  fixedJobs,
  getServiceDetail,
  howItWorks,
  priceLabel,
} from "@/lib/services";
import { getLiveWork, getPublicScorecard, getServiceReviews } from "@/lib/service-proof";
import { reviewServices } from "@/lib/reviews";
import { ServiceSearch } from "@/components/services/ServiceSearch";
import { ServiceTile } from "@/components/services/ServiceTile";
import { Stars } from "@/components/reviews/Stars";
import { Reveal } from "@/components/Reveal";
import { ArrowRightIcon, BoltIcon, CheckIcon, PhoneIcon, ShieldIcon, WhatsAppIcon, iconByName } from "@/components/Icons";
import { waLink } from "@/lib/site";

export const metadata: Metadata = {
  title: "Electrical Services in Greater Accra",
  description:
    "Home, commercial and industrial, solar and backup, testing and safety, emergency, projects, automation, home appliances, plan drawing and mining electrical support across Greater Accra. Price approved first, every job tested.",
  alternates: { canonical: "/services" },
};

export const revalidate = 300;

const PROOFS = [
  { title: "Price approved first", text: "No work starts until you say yes to the price." },
  { title: "Every job tested", text: "Test results go into your handover pack." },
  { title: "Photos of every job", text: "Before, during and after, on your job tracker." },
  { title: "Written warranty", text: "Workmanship warranty printed in your pack." },
];

const FAQ = [
  {
    q: "Is sending a request the same as a booking?",
    a: "No. Your request shows as “Request received (not yet booked)” until we confirm a time with you. Then it changes to “Visit scheduled”.",
  },
  {
    q: "How do I follow my job?",
    a: "We send you a private link to your job tracker. You see each stage, photos as the work happens, test results, and you approve the price there.",
  },
  {
    q: "What is the handover pack?",
    a: "Your approved quote, test results for every circuit, before-and-after photos, materials and warranties, with a QR code anyone can scan to check it is genuine.",
  },
  {
    q: "Which areas do you cover?",
    a: `${site.serviceArea}. Further away? Ask us and we will tell you honestly whether we can come.`,
  },
];

/** Services hub (Services Redesign Blueprint, step 1). */
export default async function ServicesPage() {
  const [scorecard, liveWork, reviews] = await Promise.all([
    getPublicScorecard(),
    getLiveWork(undefined, 8),
    getServiceReviews(undefined, 3),
  ]);
  const popular = fixedJobs.filter((j) => j.popular);
  const chips = [
    { href: "/services/home-electrical", label: "Home" },
    { href: "/services/commercial-industrial", label: "Business" },
    { href: "/services/solar-backup", label: "Solar" },
    { href: "/services/emergency", label: "Emergency", urgent: true },
  ];
  const serviceLabel = (id: string) => reviewServices.find((s) => s.id === id)?.label ?? "";

  return (
    <>
      {/* Hero: search first */}
      <section className="relative overflow-hidden border-b border-white/5">
        <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(60%_70%_at_50%_0%,#000_25%,transparent_100%)]" />
        <div className="shell relative py-14 sm:py-20">
          <Reveal>
            <p className="eyebrow">Our services</p>
            <h1 className="page-title mt-3 max-w-3xl">Electrical help you can trust, from a single socket to a solar farm.</h1>
            <p className="lead mt-5 max-w-2xl">
              Ten services, one accountable team. You approve the price first, every job is tested, and you get a written
              handover pack with photos and test results.
            </p>
            <div className="mt-7">
              <ServiceSearch />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {chips.map((c) => (
                <Link
                  key={c.href}
                  href={c.href}
                  className={
                    c.urgent
                      ? "rounded-full bg-red-500/15 px-4 py-2 text-sm font-semibold text-red-200 ring-1 ring-red-400/30 hover:bg-red-500/25"
                      : "rounded-full bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 hover:ring-volt-400/50"
                  }
                >
                  {c.label}
                </Link>
              ))}
            </div>
            <p className="mt-5 text-sm text-mist-400">
              Emergency line{" "}
              <a href={`tel:${site.emergencyPhone.tel}`} className="font-semibold text-white hover:text-accent-300">
                {site.emergencyPhone.label}
              </a>{" "}
              · Mon–Fri 7am–7pm, Sat 8am–6pm, Sunday emergency line only ·{" "}
              <Link href="/track" className="link-accent">
                Track my job
              </Link>
            </p>
          </Reveal>
        </div>
      </section>

      {/* Ten core services */}
      <section className="shell section" aria-labelledby="all-services">
        <h2 id="all-services" className="section-title">
          Everything electrical, in one trusted place
        </h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {coreServices().map((g, i) => (
            <Reveal key={g.id} delay={(i % 5) * 50} className="h-full">
              <ServiceTile group={g} />
            </Reveal>
          ))}
        </div>
      </section>

      {/* Fixed-price jobs */}
      <section className="section-alt" aria-labelledby="fixed-jobs">
        <div className="shell section">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="fixed-jobs" className="section-title">
                Popular fixed-price jobs
              </h2>
              <p className="mt-2 text-mist-300">Book in one tap. Anything else gets a quote you approve first.</p>
            </div>
            <Link href="/book" className="link-accent">
              All jobs <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {popular.map((j) => (
              <li key={j.id}>
                <Link
                  href={`/book?job=${j.id}`}
                  className="flex h-full items-center justify-between gap-4 rounded-2xl border border-white/10 bg-ink-900/60 p-4 transition-colors hover:border-volt-400/60"
                >
                  <span>
                    <span className="block font-semibold text-white">{j.title}</span>
                    <span className="text-xs text-mist-400">
                      {j.includes} · {j.time}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-sm font-semibold text-accent-300">{priceLabel(j)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works */}
      <section className="shell section" aria-labelledby="how">
        <h2 id="how" className="section-title">
          How it works
        </h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {howItWorks.map((s, i) => (
            <li key={s.title} className="card card-quiet">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-volt-400 font-display text-sm font-extrabold text-on-accent">
                {i + 1}
              </span>
              <h3 className="mt-3 font-bold text-white">{s.title}</h3>
              <p className="mt-1 text-sm text-mist-400">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Proof */}
      <section className="section-alt" aria-labelledby="proof">
        <div className="shell section">
          <h2 id="proof" className="section-title">
            Proof you can check
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PROOFS.map((p) => (
              <li key={p.title} className="card card-quiet flex gap-3">
                <ShieldIcon className="mt-0.5 h-5 w-5 shrink-0 text-accent-300" />
                <span>
                  <span className="block font-bold text-white">{p.title}</span>
                  <span className="text-sm text-mist-400">{p.text}</span>
                </span>
              </li>
            ))}
          </ul>
          {scorecard && (
            <div className="mt-6 rounded-2xl border border-volt-400/25 bg-volt-500/5 p-5">
              <p className="text-sm font-semibold text-white">Measured on our last {scorecard.jobsHandedOver} handed-over jobs</p>
              <dl className="mt-3 grid gap-4 sm:grid-cols-4">
                {[
                  ["Average first reply", scorecard.replyMinutes != null ? `${scorecard.replyMinutes} min` : null],
                  ["Jobs tested", scorecard.testedPercent != null ? `${scorecard.testedPercent}%` : null],
                  ["Photos per job", scorecard.photosPerJob != null ? String(scorecard.photosPerJob) : null],
                  ["Fixed on first visit", scorecard.firstVisitPercent != null ? `${scorecard.firstVisitPercent}%` : null],
                ]
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-xs uppercase tracking-wide text-mist-400">{k}</dt>
                      <dd className="font-display text-2xl font-extrabold text-white">{v}</dd>
                    </div>
                  ))}
              </dl>
            </div>
          )}
        </div>
      </section>

      {/* Live work */}
      {liveWork.length > 0 && (
        <section className="shell section" aria-labelledby="live-work">
          <h2 id="live-work" className="section-title">
            Live from our jobs
          </h2>
          <ul className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {liveWork.map((p) => (
              <li key={p.url} className="overflow-hidden rounded-2xl border border-white/10 bg-ink-900/60">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={p.caption} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                <p className="p-3 text-sm text-mist-200">
                  <span className="font-semibold text-white">{p.area}:</span> {p.caption}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Reviews */}
      {reviews.count > 0 && (
        <section className="shell section" aria-labelledby="svc-reviews">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="svc-reviews" className="section-title">
              What customers say
            </h2>
            <Link href="/reviews" className="link-accent">
              {reviews.average?.toFixed(1)} from {reviews.count} verified job{reviews.count === 1 ? "" : "s"} <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
          <ul className="mt-8 grid gap-4 lg:grid-cols-3">
            {reviews.reviews.map((r) => (
              <li key={r.id} className="card">
                {r.overall != null && <Stars value={r.overall} />}
                <p className="mt-3 text-sm text-mist-200">{r.text}</p>
                <p className="mt-3 text-xs text-mist-400">
                  {r.name}, {r.area} · Verified job · {serviceLabel(r.service)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Extras and care plans */}
      <section className="section-alt" aria-labelledby="more">
        <div className="shell section">
          <h2 id="more" className="section-title">
            More ways we can help
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {extraServices().map((g) => {
              const Icon = iconByName[g.icon];
              return (
                <li key={g.id}>
                  <Link href={`/services/${g.id}`} className="card card-quiet block h-full transition-colors hover:border-volt-400/50">
                    <Icon className="h-6 w-6 text-accent-300" />
                    <span className="mt-3 block font-bold text-white">{g.title}</span>
                    <span className="mt-1 block text-sm text-mist-400">{getServiceDetail(g.id)?.tagline}</span>
                  </Link>
                </li>
              );
            })}
            <li>
              <Link href="/services/care-plans" className="card block h-full border-volt-400/30 transition-colors hover:border-volt-400/60">
                <ShieldIcon className="h-6 w-6 text-accent-300" />
                <span className="mt-3 block font-bold text-white">Care plans</span>
                <span className="mt-1 block text-sm text-mist-400">
                  {carePlans.length} plans: yearly checks, priority call-out and saved documents.
                </span>
              </Link>
            </li>
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section className="shell section" aria-labelledby="svc-faq">
        <h2 id="svc-faq" className="section-title">
          Questions
        </h2>
        <div className="mt-6 max-w-3xl divide-y divide-white/10 rounded-2xl border border-white/10">
          {FAQ.map((f) => (
            <details key={f.q} className="group p-5">
              <summary className="cursor-pointer list-none font-semibold text-white">
                <span className="flex items-center justify-between gap-4">
                  {f.q}
                  <span className="text-accent-300 transition-transform group-open:rotate-45">+</span>
                </span>
              </summary>
              <p className="mt-3 text-sm text-mist-300">{f.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/book" className="btn btn-primary">
            <BoltIcon className="h-4 w-4" /> Book a visit
          </Link>
          <a href={waLink("Hello EELS, I need help with: ")} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
            <WhatsAppIcon className="h-4 w-4 text-wa-accent" /> WhatsApp
          </a>
          <a href={`tel:${site.phones[0].tel}`} className="btn btn-secondary">
            <PhoneIcon className="h-4 w-4 text-accent-400" /> {site.phones[0].label}
          </a>
        </div>
        <p className="mt-4 flex items-center gap-2 text-xs text-mist-500">
          <CheckIcon className="h-4 w-4" /> Premises wiring is done by certified electricians under L.I. 2008.
        </p>
      </section>
    </>
  );
}
