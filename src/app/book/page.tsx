import type { Metadata } from "next";
import { site } from "@/lib/site";
import { QuickBook } from "@/components/services/QuickBook";
import { CheckIcon, ClockIcon, PhoneIcon, ShieldIcon, WhatsAppIcon } from "@/components/Icons";
import { Reveal } from "@/components/Reveal";
import { PageHero } from "@/components/PageHero";

export const metadata: Metadata = {
  title: "Book a Visit or Order a Service",
  description:
    "Book an electrical appointment, order a service or request a quote from EELS Electrical Service & Power Solutions in Greater Accra.",
  alternates: { canonical: "/book" },
};

const REASSURANCE = [
  { icon: CheckIcon, title: "Price approved first", text: "You approve the price before any work starts." },
  { icon: ClockIcon, title: "Live job tracker", text: "Follow every stage, with photos and test results." },
  { icon: ShieldIcon, title: "Tested and handed over", text: "Every job ends with a written handover pack." },
];

function nextSteps(): string[] {
  return [
    "We log your request with a reference number.",
    "Our team is alerted straight away.",
    // Only promise an email when the email service is actually configured.
    ...(process.env.RESEND_API_KEY ? ["You get an emailed copy of your request."] : []),
    "We contact you to confirm details, price and timing.",
  ];
}

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const one = (k: string, max = 120) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v ?? "").slice(0, max);
  };
  const date = one("date", 10);
  const NEXT_STEPS = nextSteps();

  return (
    <>
      <PageHero
        eyebrow="Book online"
        title="Book a visit or get a quote"
        lede="Three quick steps on any phone: pick the job, show us with a photo or voice note, and choose a time. You see an estimate straight away."
      />

      <section className="shell section">
        <div className="grid gap-10 lg:grid-cols-[1.35fr_0.65fr]">
          <Reveal>
            <div className="card card-p6 sm:card-p8">
              <QuickBook
                initialCategory={one("category", 40)}
                initialJob={one("job", 40)}
                initialArea={one("area", 80)}
                initialDate={/^\d{4}-\d{2}-\d{2}$/.test(date) ? date : ""}
                initialService={one("service")}
                initialDetails={one("details", 500)}
              />
            </div>
          </Reveal>

          <Reveal delay={120}>
            <aside className="space-y-4 lg:sticky lg:top-24">
              <div className="card">
                <h2 className="font-display text-lg font-extrabold text-white">What happens next</h2>
                <ol className="mt-4 space-y-3 text-sm text-mist-300">
                  {NEXT_STEPS.map((s, i) => (
                    <li key={s} className="flex gap-3">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-volt-500/15 text-xs font-bold text-accent-300">
                        {i + 1}
                      </span>
                      {s}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="card space-y-3">
                {REASSURANCE.map((r) => (
                  <div key={r.title} className="flex gap-3">
                    <r.icon className="mt-0.5 h-5 w-5 shrink-0 text-forge-accent-400" />
                    <div>
                      <div className="text-sm font-semibold text-white">{r.title}</div>
                      <div className="text-xs text-mist-400">{r.text}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-forge-500/20 bg-forge-500/10 p-6">
                <h2 className="font-display text-lg font-extrabold text-white">
                  Urgent electrical fault?
                </h2>
                <p className="mt-2 text-sm text-forge-accent-200">
                  Don&apos;t wait on a form — call the emergency line to check availability. Keep
                  away from sparking or live equipment.
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  {site.phones.map((p) => (
                    <a
                      key={p.tel}
                      href={`tel:${p.tel}`}
                      className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-ink-950/40 px-3 py-2 text-sm font-medium text-white transition-colors hover:border-forge-400/50"
                    >
                      <PhoneIcon className="h-4 w-4 text-forge-accent-400" /> {p.label}
                    </a>
                  ))}
                  <a
                    href={`tel:${site.emergencyPhone.tel}`}
                    className="inline-flex items-center gap-2 rounded-lg border border-forge-400/40 bg-forge-500/15 px-3 py-2 text-sm font-semibold text-forge-accent-100 transition-colors hover:border-forge-300/70"
                  >
                    <PhoneIcon className="h-4 w-4 text-forge-accent-300" /> {site.emergencyPhone.label}{" "}
                    <span className="text-xs font-normal text-forge-accent-200">(emergency)</span>
                  </a>
                  <a
                    href={`https://wa.me/${site.whatsapp}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-wa btn-sm justify-center"
                  >
                    <WhatsAppIcon className="h-4 w-4" /> WhatsApp
                  </a>
                </div>
              </div>
            </aside>
          </Reveal>
        </div>
      </section>
    </>
  );
}
