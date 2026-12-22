import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { getSubmissionByRef } from "@/lib/db";
import { checkSignature, effectiveStage, getJob, handoverPath, jobStages, stageIndex } from "@/lib/jobs";
import { getServiceGroup, site, waLink } from "@/lib/site";
import { formatGhs } from "@/lib/services";
import { ApproveQuote, ExtraDecision, NoteForm, RateJob } from "@/components/jobs/CustomerActions";
import { CheckIcon, ClipboardIcon, PhoneIcon, ShieldIcon, WhatsAppIcon } from "@/components/Icons";

export const metadata: Metadata = { title: "Your job", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const time = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Accra", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : "";

const photoLabel: Record<string, string> = { before: "Before", during: "During", after: "After", board: "Labelled board", fault: "Fault found" };

function Invalid() {
  return (
    <section className="shell section">
      <div className="card max-w-xl">
        <h1 className="font-display text-2xl font-extrabold text-white">This link is not valid</h1>
        <p className="mt-3 text-mist-300">
          Check the link we sent you, or look up your request with its reference and phone number.
        </p>
        <Link href="/track" className="btn btn-primary mt-6">
          Track my request
        </Link>
      </div>
    </section>
  );
}

/** Live job tracker (Services blueprint step 4): customers watch the work happen. */
export default async function JobPage({
  params,
  searchParams,
}: {
  params: Promise<{ ref: string }>;
  searchParams: Promise<{ k?: string }>;
}) {
  const { ref: rawRef } = await params;
  const { k = "" } = await searchParams;
  const ref = decodeURIComponent(rawRef);
  if (!checkSignature(ref, k)) return <Invalid />;
  const sub = await getSubmissionByRef(ref);
  if (!sub) return <Invalid />;
  const job = await getJob(sub.id);
  const current = effectiveStage(sub, job);
  const group = getServiceGroup(sub.serviceCategory);
  const pendingExtras = job?.extras.filter((x) => x.status === "pending") ?? [];
  const decidedExtras = job?.extras.filter((x) => x.status !== "pending") ?? [];
  const photos = [...(job?.photos ?? [])].sort((a, b) => a.at.localeCompare(b.at));
  const pack = job?.handover.issuedAt ? handoverPath(sub.ref) : null;

  return (
    <section className="shell section">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Your job</p>
          <h1 className="page-title mt-2 text-3xl sm:text-4xl">
            {sub.service || group?.title || "Electrical work"}
          </h1>
          <p className="mt-2 text-mist-300">
            <span className="font-mono text-accent-300">{sub.ref}</span>
            {sub.city ? ` · ${sub.city}` : ""}
          </p>
        </div>
        <span className={clsx("pill ring-1", current < 0 ? "bg-white/5 text-mist-300 ring-white/10" : "bg-volt-500/15 text-accent-200 ring-volt-400/30")}>
          {current < 0 ? "Closed" : jobStages[current].label}
        </span>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[0.8fr_1.4fr_0.9fr]">
        {/* Timeline */}
        <div className="card">
          <h2 className="font-display text-lg font-extrabold text-white">Progress</h2>
          <ol className="mt-4 space-y-3">
            {jobStages.map((s, i) => {
              const done = i <= current;
              return (
                <li key={s.id} className="flex gap-3" aria-current={i === current ? "step" : undefined}>
                  <span
                    className={clsx(
                      "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold",
                      done ? "bg-volt-400 text-on-accent" : "border border-white/15 text-mist-500",
                    )}
                  >
                    {done ? <CheckIcon className="h-3.5 w-3.5" strokeWidth={2.6} /> : i + 1}
                  </span>
                  <span className={clsx("text-sm", done ? "text-white" : "text-mist-500", i === current && "font-bold")}>
                    {s.label}
                    {job?.stageTimes[s.id] && <span className="block text-xs text-mist-500">{time(job.stageTimes[s.id])}</span>}
                  </span>
                </li>
              );
            })}
          </ol>
          {current === 0 && (
            <p className="mt-4 text-xs text-mist-400">
              Request received (not yet booked). It shows &ldquo;Visit scheduled&rdquo; once we confirm a time with you.
            </p>
          )}
        </div>

        {/* Main column */}
        <div className="space-y-6">
          {job?.quote.sentAt && job.quote.amount != null && (
            <div className={clsx("card", !job.quote.approvedAt && "border-volt-400/40")}>
              <h2 className="font-display text-lg font-extrabold text-white">
                {job.quote.approvedAt ? "Quote approved" : "Your quote"}: {formatGhs(job.quote.amount)}
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm text-mist-300">{job.quote.summary}</p>
              {job.quote.approvedAt ? (
                <p className="mt-3 text-sm text-emerald-300">
                  Approved by {job.quote.approvedName} on {time(job.quote.approvedAt)}. Any change needs your OK first.
                </p>
              ) : (
                <ApproveQuote jobRef={sub.ref} k={k} />
              )}
            </div>
          )}

          {pendingExtras.map((x) => (
            <div key={x.id} className="card border-amber-400/40">
              <h2 className="font-display text-lg font-extrabold text-white">Extra work needs your OK</h2>
              <p className="mt-2 text-sm text-mist-200">{x.text}</p>
              {x.amount != null && <p className="mt-1 text-sm font-semibold text-white">{formatGhs(x.amount)}</p>}
              <p className="mt-1 text-xs text-mist-400">Nothing extra is done unless you approve it here.</p>
              <ExtraDecision jobRef={sub.ref} k={k} id={x.id} />
            </div>
          ))}

          <div className="card">
            <h2 className="font-display text-lg font-extrabold text-white">Live photo feed</h2>
            {photos.length === 0 ? (
              <p className="mt-2 text-sm text-mist-400">Photos appear here as the technician works: before, during and after.</p>
            ) : (
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((p) => (
                  <li key={p.url}>
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt={p.caption || photoLabel[p.stage]} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                    </a>
                    <p className="mt-1 text-xs text-mist-400">
                      {time(p.at)} · {p.caption || photoLabel[p.stage]}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card">
            <h2 className="font-display text-lg font-extrabold text-white">Test results</h2>
            {job && job.tests.length > 0 ? (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-mist-400">
                    <tr>
                      <th className="py-2 pr-3">Circuit</th>
                      <th className="py-2 pr-3">Breaker</th>
                      <th className="py-2 pr-3">Insulation</th>
                      <th className="py-2 pr-3">Earth loop</th>
                      <th className="py-2 pr-3">RCD trip</th>
                      <th className="py-2">Result</th>
                    </tr>
                  </thead>
                  <tbody className="text-mist-200">
                    {job.tests.map((t, i) => (
                      <tr key={i} className="border-t border-white/5">
                        <td className="py-2 pr-3">{t.circuit}</td>
                        <td className="py-2 pr-3">{t.breaker}</td>
                        <td className="py-2 pr-3">{t.insulation}</td>
                        <td className="py-2 pr-3">{t.earthLoop}</td>
                        <td className="py-2 pr-3">{t.rcdMs}</td>
                        <td className={clsx("py-2 font-semibold", t.result === "fix" ? "text-amber-300" : t.result === "pass" ? "text-emerald-300" : "text-mist-400")}>
                          {t.result === "pass" ? "Pass" : t.result === "fix" ? "Needs fixing" : "Pending"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-2 text-sm text-mist-400">Results appear here as each circuit is measured.</p>
            )}
          </div>

          {decidedExtras.length > 0 && (
            <div className="card">
              <h2 className="font-display text-lg font-extrabold text-white">Changes you answered</h2>
              <ul className="mt-3 space-y-2 text-sm text-mist-300">
                {decidedExtras.map((x) => (
                  <li key={x.id}>
                    {x.status === "approved" ? "Approved" : "Declined"}: {x.text}
                    {x.amount != null ? ` (${formatGhs(x.amount)})` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="card">
            <h2 className="font-display text-lg font-extrabold text-white">Messages</h2>
            {job && job.notes.length > 0 && (
              <ul className="mt-3 space-y-3">
                {job.notes.map((n, i) => (
                  <li key={i} className={clsx("rounded-xl p-3 text-sm", n.from === "team" ? "bg-volt-500/10 text-mist-100" : "bg-white/5 text-mist-200")}>
                    <span className="block text-xs text-mist-400">
                      {n.from === "team" ? "EELS" : "You"} · {time(n.at)}
                    </span>
                    {n.text}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4">
              <NoteForm jobRef={sub.ref} k={k} />
            </div>
          </div>
        </div>

        {/* Side column */}
        <aside className="space-y-6">
          <div className="card">
            <h2 className="font-display text-lg font-extrabold text-white">Your technician</h2>
            {job?.technician.name ? (
              <>
                <p className="mt-3 font-semibold text-white">{job.technician.name}</p>
                {job.technician.certNo && <p className="text-sm text-mist-400">Cert no. {job.technician.certNo}</p>}
              </>
            ) : (
              <p className="mt-3 text-sm text-mist-400">We name your technician when the visit is scheduled.</p>
            )}
            {job?.eta && current < stageIndex("in_progress") && (
              <p className="mt-3 rounded-xl bg-volt-500/10 p-3 text-sm font-semibold text-accent-200">
                Arriving in {job.eta}
              </p>
            )}
            <p className="mt-3 flex gap-2 text-xs text-mist-400">
              <ShieldIcon className="h-4 w-4 shrink-0 text-accent-300" /> Safe arrival: ask to see their EELS ID before letting them in.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <a href={`tel:${site.phones[0].tel}`} className="btn btn-secondary btn-sm">
                <PhoneIcon className="h-4 w-4" /> Call
              </a>
              <a href={waLink(`Hello EELS, about my job ${sub.ref}: `)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                <WhatsAppIcon className="h-4 w-4 text-wa-accent" /> WhatsApp
              </a>
            </div>
          </div>

          <div className="card">
            <h2 className="font-display text-lg font-extrabold text-white">Your documents</h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li className="flex items-center gap-2 text-mist-200">
                <ClipboardIcon className="h-4 w-4 text-accent-300" />
                Quote {job?.quote.approvedAt ? "(approved)" : job?.quote.sentAt ? "(waiting for you)" : "(not sent yet)"}
              </li>
              <li className="flex items-center gap-2 text-mist-200">
                <ClipboardIcon className="h-4 w-4 text-accent-300" />
                {pack ? (
                  <Link href={pack} className="link-accent">
                    Handover pack: test certificate, photos, warranty
                  </Link>
                ) : (
                  <span>Handover pack (after testing)</span>
                )}
              </li>
            </ul>
          </div>

          {current >= stageIndex("handover") && current < stageIndex("paid") && (
            <div className="card">
              <h2 className="font-display text-lg font-extrabold text-white">Payment</h2>
              <ul className="mt-3 space-y-1 text-sm text-mist-300">
                {site.payments.methods.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-mist-400">
                Mobile Money: {site.payments.mobileMoney.label}. Use {sub.ref} as the reference. We never ask for your PIN.
              </p>
            </div>
          )}

          <div className="card">
            <h2 className="font-display text-lg font-extrabold text-white">Rate this job</h2>
            {current >= stageIndex("paid") ? (
              <>
                <p className="mt-2 text-sm text-mist-400">Tell others how it went, good or bad. Every genuine review is shown.</p>
                <div className="mt-3">
                  <RateJob jobRef={sub.ref} k={k} />
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-mist-400">Only completed and paid jobs can leave reviews, so every rating is real.</p>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
