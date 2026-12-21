import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { loadKnowledge, type KnowledgeEntry } from "@/lib/knowledge";
import { site, waLink } from "@/lib/site";

export const metadata: Metadata = {
  title: "Help centre",
  description: "Answers to common questions about EELS products, delivery, payments, returns, bookings and electrical safety.",
  alternates: { canonical: "/help" },
};
export const revalidate = 300;

/** Topic groups for the built-in answers; answers the team adds go under "More answers". */
const groups: { title: string; ids: string[] }[] = [
  { title: "Safety and emergencies", ids: ["emergency", "security"] },
  { title: "Orders, delivery and payment", ids: ["order", "delivery", "payments", "payment-methods", "returns", "warranty", "stock", "pricing", "bulk"] },
  { title: "Bookings and quotes", ids: ["booking", "quote", "installation"] },
  { title: "Products", ids: ["mcb", "rccb", "cable", "lighting", "solar", "ev", "brands"] },
  { title: "About EELS", ids: ["company", "owner", "location", "hours", "contact", "assistant"] },
];

function Answer({ entry }: { entry: KnowledgeEntry }) {
  return (
    <details className="group rounded-xl border border-white/10 bg-ink-900/40 open:border-white/20">
      <summary className="cursor-pointer list-none p-4 font-semibold text-white [&::-webkit-details-marker]:hidden">
        <span className="mr-2 inline-block text-accent-300 transition-transform group-open:rotate-90">›</span>
        {entry.question}
      </summary>
      <p className="whitespace-pre-line px-4 pb-4 text-sm leading-relaxed text-mist-200">{entry.answer}</p>
    </details>
  );
}

export default async function HelpPage() {
  const knowledge = await loadKnowledge();
  const byId = new Map(knowledge.map((k) => [k.id, k]));
  const placed = new Set(groups.flatMap((g) => g.ids));
  const learned = knowledge.filter((k) => k.source === "learned" && !placed.has(k.id));

  return (
    <>
      <PageHero
        eyebrow="Help"
        title="Help centre"
        lede="Quick answers to the questions customers ask most. Our AI assistant uses the same answers, so you get the same reply wherever you ask."
      />
      <section className="shell section space-y-10">
        <div className="rounded-2xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-100">
          <b>Sparks, smoke, a burning smell or someone had a shock?</b> Keep away, call 112 if there is fire or anyone is
          hurt, then call our emergency line on{" "}
          <a href={`tel:${site.emergencyPhone.tel}`} className="font-bold underline">
            {site.emergencyPhone.label}
          </a>
          .
        </div>
        {groups.map((g) => {
          const entries = g.ids.map((id) => byId.get(id)).filter((e): e is KnowledgeEntry => Boolean(e));
          if (entries.length === 0) return null;
          return (
            <div key={g.title}>
              <h2 className="font-display text-xl font-bold text-white">{g.title}</h2>
              <div className="mt-3 space-y-2">
                {entries.map((e) => (
                  <Answer key={e.id} entry={e} />
                ))}
              </div>
            </div>
          );
        })}
        {learned.length > 0 && (
          <div>
            <h2 className="font-display text-xl font-bold text-white">More answers</h2>
            <div className="mt-3 space-y-2">
              {learned.map((e) => (
                <Answer key={e.id} entry={e} />
              ))}
            </div>
          </div>
        )}
        <div className="card card-p6 max-w-2xl">
          <p className="font-semibold text-white">Didn&apos;t find your answer?</p>
          <p className="mt-1 text-sm text-mist-300">
            Ask the assistant in the corner of any page, or talk to a person on{" "}
            <a href={waLink(`Hello ${site.shortName}, I have a question.`)} target="_blank" rel="noopener noreferrer" className="link-accent">
              WhatsApp
            </a>{" "}
            or through our{" "}
            <Link href="/contact" className="link-accent">
              contact page
            </Link>
            .
          </p>
        </div>
      </section>
    </>
  );
}
