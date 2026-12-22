import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getServiceGroup, serviceGroups, site, waLink } from "@/lib/site";
import { carePlans, getServiceDetail, jobsFor, priceLabel } from "@/lib/services";
import { getLiveWork, getServiceReviews } from "@/lib/service-proof";
import { jsonLdString } from "@/lib/security";
import { ServiceArt } from "@/components/ServiceArt";
import { SolarEvContact } from "@/components/SolarEvContact";
import { BookingBox } from "@/components/services/BookingBox";
import { Stars } from "@/components/reviews/Stars";
import { ArrowRightIcon, CheckIcon, ClipboardIcon, PhoneIcon, ShieldIcon, WhatsAppIcon, iconByName } from "@/components/Icons";

type Params = { slug: string };

export const dynamicParams = false;
export const revalidate = 300;

export function generateStaticParams(): Params[] {
  return serviceGroups.map((g) => ({ slug: g.id }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const group = getServiceGroup(slug);
  if (!group) return {};
  const detail = getServiceDetail(slug);
  return {
    title: `${group.title} in Greater Accra`,
    description: detail ? `${detail.tagline} ${group.blurb}` : group.blurb,
    alternates: { canonical: `/services/${group.id}` },
    openGraph: { title: `${group.title} · ${site.shortName}`, description: group.blurb },
  };
}

const TABS = [
  { id: "included", label: "What's included" },
  { id: "process", label: "Process" },
  { id: "pricing", label: "Pricing guide" },
  { id: "live-work", label: "Live work" },
  { id: "faq", label: "FAQ" },
  { id: "reviews", label: "Reviews" },
];

/** Service detail page: one template for every service (blueprint step 2). */
export default async function ServiceDetailPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const group = getServiceGroup(slug);
  const detail = getServiceDetail(slug);
  if (!group || !detail) notFound();

  const Icon = iconByName[group.icon];
  const isEmergency = group.id === "emergency";
  const jobs = jobsFor(group.id);
  const plan = carePlans.find((p) => p.id === detail.carePlan);
  const [photos, reviews] = await Promise.all([
    getLiveWork(group.id, 6),
    detail.reviewService ? getServiceReviews(detail.reviewService, 4) : Promise.resolve({ reviews: [], count: 0, average: null }),
  ]);
  const others = serviceGroups.filter((g) => g.id !== group.id && g.tier === "core").slice(0, 3);

  // Review markup only for genuine reviews shown on this page.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: group.title,
    serviceType: group.title,
    areaServed: site.serviceArea,
    provider: { "@type": "Electrician", name: site.name, telephone: site.phones[0].tel, url: site.url },
    ...(reviews.count > 0 && reviews.average != null
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: reviews.average, reviewCount: reviews.count, bestRating: 5, worstRating: 1 } }
      : {}),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />

      {/* Header */}
      <section className="relative overflow-hidden border-b border-white/5">
        <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(60%_70%_at_30%_0%,#000_25%,transparent_100%)]" />
        <div className="shell relative grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-2">
          <div>
            <nav aria-label="Breadcrumb" className="text-sm text-mist-400">
              <ol className="flex flex-wrap items-center gap-2">
                <li>
                  <Link href="/" className="hover:text-accent-300">Home</Link>
                </li>
                <li aria-hidden="true">/</li>
                <li>
                  <Link href="/services" className="hover:text-accent-300">Services</Link>
                </li>
                <li aria-hidden="true">/</li>
                <li aria-current="page" className="text-mist-200">{group.title}</li>
              </ol>
            </nav>
            <div className="mt-6 flex items-center gap-3">
              <span className="icon-chip">
                <Icon className="h-6 w-6" />
              </span>
              <p className="eyebrow">
                Service {detail.number}
                {group.tier === "extra" ? " · Extra" : ""}
              </p>
            </div>
            <h1 className="page-title mt-4">{group.title}</h1>
            <p className="mt-3 font-display text-lg font-bold text-accent-200">{detail.tagline}</p>
            {reviews.count > 0 && reviews.average != null && (
              <p className="mt-3 flex items-center gap-2 text-sm text-mist-300">
                <Stars value={reviews.average} /> {reviews.average.toFixed(1)} from {reviews.count} completed job{reviews.count === 1 ? "" : "s"} (verified only)
              </p>
            )}
            <p className="lead mt-5 max-w-xl">{detail.intro}</p>
            {detail.confirmFirst && (
              <p className="mt-4 max-w-xl rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">
                We take on this work only where our qualified team or partners can deliver it safely. We confirm who will do
                your job before we quote.
              </p>
            )}
            {isEmergency && (
              <div className="mt-6 flex flex-wrap gap-3">
                <a href={`tel:${site.emergencyPhone.tel}`} className="btn btn-primary">
                  <PhoneIcon className="h-4 w-4" /> Call {site.emergencyPhone.label}
                </a>
                <a href={waLink("EMERGENCY: ")} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                  <WhatsAppIcon className="h-4 w-4 text-wa-accent" /> WhatsApp
                </a>
              </div>
            )}
          </div>
          <div className="overflow-hidden rounded-3xl border border-white/10">
            <ServiceArt id={group.id} className="aspect-[16/9]" />
          </div>
        </div>
      </section>

      {/* Section tabs */}
      <nav aria-label="On this page" className="sticky top-16 z-20 border-b border-white/5 bg-ink-950/90 backdrop-blur">
        <ul className="shell flex gap-1 overflow-x-auto py-2 [scrollbar-width:none]">
          {TABS.map((t) => (
            <li key={t.id}>
              <a href={`#${t.id}`} className="block whitespace-nowrap rounded-lg px-3 py-2 text-sm text-mist-200 hover:bg-white/5 hover:text-white">
                {t.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="shell section grid gap-10 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-14">
          {/* What we do */}
          <section id="included" className="scroll-mt-32">
            <h2 className="section-title">What we do</h2>
            <ul className="mt-6 grid gap-x-6 gap-y-3 text-sm text-mist-200 sm:grid-cols-2">
              {detail.whatWeDo.map((item) => (
                <li key={item} className="flex gap-2.5">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              <div className="card card-quiet">
                <h3 className="font-bold text-white">Who it is for</h3>
                <p className="mt-2 text-sm text-mist-300">{detail.whoFor}</p>
                <h3 className="mt-5 font-bold text-white">What we need to quote</h3>
                <ul className="mt-2 space-y-2 text-sm text-mist-300">
                  {group.quoteNeeds.map((n) => (
                    <li key={n} className="flex gap-2">
                      <ClipboardIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" />
                      {n}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="card border-volt-400/25">
                <h3 className="font-bold text-white">You get at handover</h3>
                <ul className="mt-3 space-y-2 text-sm text-mist-200">
                  {detail.handover.map((h) => (
                    <li key={h} className="flex gap-2">
                      <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" />
                      {h}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* Process */}
          <section id="process" className="scroll-mt-32">
            <h2 className="section-title">How it works</h2>
            <ol className="mt-6 grid gap-3 sm:grid-cols-5">
              {detail.process.map((step, i) => (
                <li key={step} className="rounded-2xl border border-white/10 bg-ink-900/60 p-4">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-volt-400 text-sm font-extrabold text-on-accent">{i + 1}</span>
                  <span className="mt-2 block text-sm font-semibold text-white">{step}</span>
                </li>
              ))}
            </ol>
            <p className="mt-6 flex gap-3 rounded-2xl border border-white/10 bg-ink-900/40 p-4 text-sm text-mist-300">
              <ShieldIcon className="mt-0.5 h-5 w-5 shrink-0 text-accent-300" />
              <span>
                <strong className="text-white">Safety and standards: </strong>
                {detail.safety}
              </span>
            </p>
          </section>

          {/* Pricing guide */}
          <section id="pricing" className="scroll-mt-32">
            <h2 className="section-title">Pricing guide</h2>
            {jobs.length > 0 ? (
              <ul className="mt-6 divide-y divide-white/10 rounded-2xl border border-white/10">
                {jobs.map((j) => (
                  <li key={j.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <span>
                      <span className="block font-semibold text-white">{j.title}</span>
                      <span className="text-xs text-mist-400">
                        {j.includes} · typical time {j.time}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-accent-300">{priceLabel(j)}</span>
                      {!isEmergency && (
                        <Link href={`/book?job=${j.id}`} className="btn btn-secondary btn-sm">
                          Book
                        </Link>
                      )}
                    </span>
                  </li>
                ))}
                <li className="flex items-center justify-between gap-3 p-4">
                  <span className="text-sm text-mist-300">Bigger or custom work</span>
                  <span className="text-sm font-semibold text-accent-300">Quote after survey</span>
                </li>
              </ul>
            ) : (
              <p className="mt-4 text-mist-300">Every job is different, so you get a written quote after a quick review. You approve it before any work starts.</p>
            )}
            <p className="mt-3 text-xs text-mist-500">Final prices are confirmed in your quote. Materials carry the manufacturer warranty.</p>
          </section>

          {/* Live work */}
          <section id="live-work" className="scroll-mt-32">
            <h2 className="section-title">Live work</h2>
            {photos.length > 0 ? (
              <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
                {photos.map((p) => (
                  <li key={p.url} className="overflow-hidden rounded-2xl border border-white/10">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={p.caption} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                    <p className="p-3 text-xs text-mist-300">
                      {p.area} · {p.caption}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-mist-300">
                Photos from our recent {group.short.toLowerCase()} jobs appear here, shared with each customer&apos;s permission.
                Every customer sees their own job&apos;s photos on their job tracker.
              </p>
            )}
          </section>

          {/* FAQ */}
          <section id="faq" className="scroll-mt-32">
            <h2 className="section-title">Frequently asked questions</h2>
            <div className="mt-6 divide-y divide-white/10 rounded-2xl border border-white/10">
              {detail.faqs.map((f) => (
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
          </section>

          {/* Reviews */}
          <section id="reviews" className="scroll-mt-32">
            <h2 className="section-title">Reviews</h2>
            {reviews.count > 0 ? (
              <>
                <ul className="mt-6 grid gap-4 sm:grid-cols-2">
                  {reviews.reviews.map((r) => (
                    <li key={r.id} className="card">
                      {r.overall != null && <Stars value={r.overall} />}
                      <p className="mt-3 text-sm text-mist-200">{r.text}</p>
                      <p className="mt-3 text-xs text-mist-400">
                        {r.name}, {r.area} · Verified job
                      </p>
                      {r.reply && <p className="mt-3 rounded-xl bg-white/5 p-3 text-xs text-mist-300">Reply from EELS: {r.reply}</p>}
                    </li>
                  ))}
                </ul>
                <Link href="/reviews" className="link-accent mt-4 inline-flex">
                  All reviews <ArrowRightIcon className="h-4 w-4" />
                </Link>
              </>
            ) : (
              <p className="mt-4 text-mist-300">Only customers with a completed, paid job can review, so every rating here is real.</p>
            )}
          </section>
        </div>

        {/* Sticky side column */}
        <aside className="space-y-6 lg:sticky lg:top-32 lg:self-start">
          {isEmergency ? (
            <div className="card border-red-400/40">
              <h2 className="font-display text-lg font-extrabold text-white">Emergency right now?</h2>
              <ol className="mt-3 space-y-2 text-sm text-mist-200">
                <li>1. Fire, smoke or someone hurt? Call 112 first.</li>
                <li>2. Keep away from the fault and from water.</li>
                <li>3. Switch off at the main only if you can do it safely and dry.</li>
                <li>4. Then call our emergency line.</li>
              </ol>
              <a href={`tel:${site.emergencyPhone.tel}`} className="btn btn-primary mt-4 w-full">
                <PhoneIcon className="h-4 w-4" /> {site.emergencyPhone.label}
              </a>
              <p className="mt-3 text-xs text-mist-400">{site.emergency}. Sunday: emergency line only.</p>
            </div>
          ) : (
            <BookingBox serviceId={group.id} title={group.title} />
          )}
          {detail.shopDept && (
            <Link href={`/shop?dept=${detail.shopDept}`} className="card card-quiet block transition-colors hover:border-volt-400/50">
              <span className="text-xs uppercase tracking-wide text-mist-400">Shop the materials</span>
              <span className="mt-1 flex items-center justify-between font-semibold text-white">
                {detail.shopLabel} <ArrowRightIcon className="h-4 w-4 text-accent-300" />
              </span>
            </Link>
          )}
          {plan && (
            <Link href="/services/care-plans" className="card card-quiet block transition-colors hover:border-volt-400/50">
              <span className="text-xs uppercase tracking-wide text-mist-400">Add a care plan</span>
              <span className="mt-1 flex items-center justify-between font-semibold text-white">
                {plan.name}: {plan.includes[0].toLowerCase()} <ArrowRightIcon className="h-4 w-4 shrink-0 text-accent-300" />
              </span>
            </Link>
          )}
          {group.id === "solar-backup" && <SolarEvContact />}
        </aside>
      </div>

      {/* Other services */}
      <section className="section-alt">
        <div className="shell section">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="section-title">Other services</h2>
            <Link href="/services" className="link-accent">
              All services <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
          <ul className="mt-6 grid gap-4 sm:grid-cols-3">
            {others.map((g) => (
              <li key={g.id}>
                <Link href={`/services/${g.id}`} className="card card-quiet block h-full hover:border-volt-400/50">
                  <span className="font-bold text-white">{g.title}</span>
                  <span className="mt-1 block text-sm text-mist-400">{g.blurb}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
