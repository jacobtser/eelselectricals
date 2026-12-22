import type { Metadata } from "next";
import Link from "next/link";
import { carePlans, guarantees } from "@/lib/services";
import { site, waLink } from "@/lib/site";
import { PageHero } from "@/components/PageHero";
import { ArrowRightIcon, CheckIcon, ShieldIcon, WhatsAppIcon } from "@/components/Icons";

export const metadata: Metadata = {
  title: "Electrical Care Plans",
  description:
    "Yearly or quarterly electrical checks, priority call-out, solar health checks and saved documents for homes, businesses, solar owners and industrial sites in Greater Accra.",
  alternates: { canonical: "/services/care-plans" },
};

/** Care plans and the guarantee ladder (Services blueprint, page 19). */
export default function CarePlansPage() {
  return (
    <>
      <PageHero
        eyebrow="Care plans"
        title="Yearly peace of mind for your power"
        lede="Regular checks, priority help when something goes wrong, reminders, and every document saved in one place. Pay monthly by Mobile Money if you prefer."
      />

      <section className="shell section">
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {carePlans.map((p) => (
            <li key={p.id} className="card flex h-full flex-col">
              <ShieldIcon className="h-7 w-7 text-accent-300" />
              <h2 className="mt-4 font-display text-xl font-extrabold text-white">{p.name}</h2>
              <p className="text-sm text-mist-400">Best for: {p.bestFor}</p>
              <ul className="mt-4 flex-1 space-y-2 text-sm text-mist-200">
                {p.includes.map((i) => (
                  <li key={i} className="flex gap-2">
                    <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" />
                    {i}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm font-semibold text-white">Price agreed with you after a first check</p>
              <Link
                href={`/book?category=care-plan&type=quote&service=${encodeURIComponent(p.name)}`}
                className="btn btn-primary btn-sm mt-4"
              >
                Join {p.name} <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-mist-400">
          Every plan includes one account for all your properties, reminders before each check, and the option to pay monthly
          by Mobile Money. Care-plan members get priority on the emergency line.
        </p>
      </section>

      <section className="section-alt">
        <div className="shell section grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="section-title">Our guarantee</h2>
            <ul className="mt-6 space-y-3 text-mist-200">
              {guarantees.map((g) => (
                <li key={g} className="flex gap-3">
                  <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-accent-300" />
                  {g}
                </li>
              ))}
            </ul>
          </div>
          <div className="card">
            <h2 className="font-display text-lg font-extrabold text-white">Not sure which plan fits?</h2>
            <p className="mt-2 text-sm text-mist-300">
              Tell us about your property and what you run on it. We suggest a plan and a price, and you decide.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a href={waLink("Hello EELS, I'd like to know which care plan suits me.")} target="_blank" rel="noopener noreferrer" className="btn btn-wa btn-sm">
                <WhatsAppIcon className="h-4 w-4" /> Ask on WhatsApp
              </a>
              <a href={`tel:${site.phones[0].tel}`} className="btn btn-secondary btn-sm">
                Call {site.phones[0].label}
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
