import type { Metadata } from "next";
import Link from "next/link";
import { site, solarEvWaLink, waLink } from "@/lib/site";
import { faqs, isReasonId, REPLY_MINUTES } from "@/lib/contact";
import {
  ArrowRightIcon,
  BoltIcon,
  ClockIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  SunIcon,
  WhatsAppIcon,
} from "@/components/Icons";
import { ContactHub } from "@/components/contact/ContactHub";
import { OpenStatusBadge } from "@/components/contact/OpenStatusBadge";
import { TrackForm } from "@/components/contact/TrackForm";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Contact EELS Electrical Service & Power Solutions in Greater Accra. Choose what you need — emergency, quote, booking, materials, solar or a question — and get a reference number and a reply within 30 minutes during opening hours.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string | string[] }>;
}) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.reason) ? sp.reason[0] : sp.reason;
  const initialReason = isReasonId(raw) ? raw : undefined;

  return (
    <>
      {/* 1. Headline and live status */}
      <section className="relative overflow-hidden border-b border-white/5">
        <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(60%_70%_at_50%_0%,#000_25%,transparent_100%)]" />
        <div className="shell relative py-12 sm:py-16">
          <p className="eyebrow">Contact</p>
          <h1 className="page-title mt-3">How can we help you today?</h1>
          <p className="lead mt-4 max-w-2xl">
            Pick what you need and we&apos;ll send it to the right person. Every request gets a
            reference number, and a person replies within {REPLY_MINUTES} minutes during opening
            hours.
          </p>
          <OpenStatusBadge className="mt-5" />
        </div>
      </section>

      {/* 2–3. Reason cards and the chosen form */}
      <section className="shell py-10 sm:py-14" aria-labelledby="reasons-heading">
        <h2 id="reasons-heading" className="sr-only scroll-mt-28">
          Choose a reason
        </h2>
        <ContactHub initialReason={initialReason} />
      </section>

      {/* 4. Every contact detail, unchanged */}
      <section className="section-alt" aria-labelledby="details-heading">
        <div className="shell py-12 sm:py-14">
          <h2 id="details-heading" className="section-title">
            All contact details
          </h2>
          <p className="mt-2 text-mist-400">
            Each number has one job, so you reach the right person first time.
          </p>
          <dl className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Detail icon={PhoneIcon} title="Main line — quotes, bookings, general">
              {site.phones.map((p) => (
                <a
                  key={p.tel}
                  href={`tel:${p.tel}`}
                  className="block font-semibold text-white hover:text-accent-300"
                >
                  {p.label}
                </a>
              ))}
            </Detail>
            <Detail icon={BoltIcon} title="Emergency line" tone="danger">
              <a
                href={`tel:${site.emergencyPhone.tel}`}
                className="block font-semibold text-white hover:text-accent-300"
              >
                {site.emergencyPhone.label}
              </a>
              <span className="block text-mist-500">Call to check availability</span>
            </Detail>
            <Detail icon={SunIcon} title="Solar & EV specialist (WhatsApp)" tone="forge">
              <a
                href={solarEvWaLink("Hello EELS, I'd like to speak with your solar & EV specialist.")}
                target="_blank"
                rel="noopener noreferrer"
                className="block font-semibold text-white hover:text-forge-accent-300"
              >
                {site.solarEv.label}
              </a>
            </Detail>
            <Detail icon={WhatsAppIcon} title="WhatsApp">
              <a
                href={waLink(`Hello ${site.shortName}, I have a question.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="block font-semibold text-white hover:text-wa-accent"
              >
                Chat with us — {site.phones[0].label}
              </a>
              <a
                href={site.whatsappChannel.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-mist-400 hover:text-wa-accent"
              >
                Channel for news and offers: {site.whatsappChannel.name}
              </a>
            </Detail>
            {site.email && (
              <Detail icon={MailIcon} title="Email">
                <a
                  href={`mailto:${site.email}`}
                  className="block break-all font-semibold text-white hover:text-accent-300"
                >
                  {site.email}
                </a>
              </Detail>
            )}
            <Detail icon={ClockIcon} title="Hours (Ghana time)">
              {site.hours.map((h) => (
                <span key={h.day} className="flex justify-between gap-4">
                  <span className="text-mist-400">{h.day}</span>
                  <span className="text-right text-mist-200">{h.time}</span>
                </span>
              ))}
            </Detail>
            <Detail icon={MapPinIcon} title="Service area">
              <span className="text-mist-200">{site.serviceArea}</span>
            </Detail>
            <Detail icon={ArrowRightIcon} title="More">
              <Link href="/book" className="block text-mist-200 hover:text-accent-300">
                Book a visit
              </Link>
              <Link href="/payment" className="block text-mist-200 hover:text-accent-300">
                Payment information
              </Link>
            </Detail>
          </dl>
        </div>
      </section>

      {/* 5. Track a request */}
      <section id="track" className="shell scroll-mt-28 py-12 sm:py-14" aria-labelledby="track-heading">
        <div className="card card-p6 sm:card-p8">
          <h2 id="track-heading" className="font-display text-2xl font-extrabold text-white">
            Track your request
          </h2>
          <p className="mt-1 text-sm text-mist-400">
            Enter your reference number and the phone number you used.
          </p>
          <div className="mt-5">
            <TrackForm />
          </div>
        </div>
      </section>

      {/* 6. FAQ */}
      <section className="shell pb-6" aria-labelledby="faq-heading">
        <h2 id="faq-heading" className="section-title">
          Quick answers
        </h2>
        <div className="mt-6 divide-y divide-white/10 rounded-2xl border border-white/10">
          {faqs.map((f) => (
            <details key={f.q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-white">
                {f.q}
                <span
                  aria-hidden
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/15 text-mist-300 transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-mist-300">{f.a}</p>
              {f.link && (
                <Link href={f.link.href} className="link-accent mt-2 text-sm">
                  {f.link.label} <ArrowRightIcon className="h-4 w-4" />
                </Link>
              )}
            </details>
          ))}
        </div>
        <p className="mt-6 text-mist-300">
          Still need help?{" "}
          <a href="#reasons-heading" className="link-accent">
            Contact us
          </a>{" "}
          or call {site.phones[0].label}.
        </p>
      </section>
    </>
  );
}

function Detail({
  icon: Icon,
  title,
  tone,
  children,
}: {
  icon: (p: { className?: string }) => React.ReactNode;
  title: string;
  tone?: "danger" | "forge";
  children: React.ReactNode;
}) {
  return (
    <div className="card card-p5">
      <dt className="flex items-center gap-3">
        <span
          className={
            tone === "danger"
              ? "icon-chip bg-red-500/15 text-red-300"
              : tone === "forge"
                ? "icon-chip icon-chip-forge"
                : "icon-chip"
          }
        >
          <Icon className="h-5 w-5" />
        </span>
        <span className="font-bold text-white">{title}</span>
      </dt>
      <dd className="mt-3 space-y-1 text-sm">{children}</dd>
    </div>
  );
}
