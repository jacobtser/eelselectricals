import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { getSubmissionByRef } from "@/lib/db";
import { checkSignature, getJob, jobTrackerPath } from "@/lib/jobs";
import { getServiceGroup, site } from "@/lib/site";
import { formatGhs, guarantees } from "@/lib/services";
import { PrintButton, SignHandover } from "@/components/jobs/CustomerActions";

export const metadata: Metadata = { title: "Handover pack", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const date = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { timeZone: "Africa/Accra", day: "numeric", month: "long", year: "numeric" }) : "";

const SAFETY_TIPS = [
  "Test your RCD every three months with its test button.",
  "Never hold a tripping breaker on, or replace it with a bigger one.",
  "Keep the board clear and dry; do not store things in front of it.",
  "Unplug appliances during storms if you have no surge protection.",
  "Call us if you smell burning, see sparks or get a shock. In a fire call 112.",
];

/**
 * The handover pack (Services blueprint step 5), built from the job record.
 * Save it as a PDF from the browser; the QR code lets anyone confirm it is
 * genuine without seeing the customer's details.
 */
export default async function HandoverPage({
  params,
  searchParams,
}: {
  params: Promise<{ ref: string }>;
  searchParams: Promise<{ k?: string }>;
}) {
  const { ref: rawRef } = await params;
  const { k = "" } = await searchParams;
  const ref = decodeURIComponent(rawRef);
  const sub = checkSignature(ref, k) ? await getSubmissionByRef(ref) : null;
  const job = sub ? await getJob(sub.id) : null;

  if (!sub || !job?.handover.issuedAt || !job.handover.code) {
    return (
      <section className="shell section">
        <div className="card max-w-xl">
          <h1 className="font-display text-2xl font-extrabold text-white">Handover pack not available</h1>
          <p className="mt-3 text-mist-300">The pack is ready once the work is finished and tested. Check the link we sent you.</p>
          <Link href="/track" className="btn btn-primary mt-6">
            Track my request
          </Link>
        </div>
      </section>
    );
  }

  const verifyUrl = `${site.url}/verify/${job.handover.code}`;
  const qr = await QRCode.toString(verifyUrl, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0b1220", light: "#ffffff" } });
  const tracker = jobTrackerPath(sub.ref);
  const group = getServiceGroup(sub.serviceCategory);
  const before = job.photos.filter((p) => p.stage === "before" || p.stage === "fault");
  const after = job.photos.filter((p) => p.stage !== "before" && p.stage !== "fault");
  const cell = "border border-zinc-300 px-2 py-1.5";

  return (
    <section className="shell section">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        {tracker && (
          <Link href={tracker} className="link-accent text-sm">
            ← Back to your job
          </Link>
        )}
        <PrintButton />
      </div>

      <article className="print-area mx-auto max-w-4xl rounded-2xl bg-white p-6 text-zinc-900 shadow-xl sm:p-10">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b-4 border-amber-400 pb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-500">{site.name}</p>
            <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">Electrical handover pack</h1>
            <p className="mt-2 text-sm text-zinc-600">
              Job {sub.ref} · {sub.service || group?.title} · {sub.city || "Greater Accra"} · {date(job.handover.issuedAt)}
            </p>
          </div>
          <div className="text-center">
            <div className="h-28 w-28" aria-label="QR code to check this pack is genuine" role="img" dangerouslySetInnerHTML={{ __html: qr }} />
            <p className="mt-1 text-[10px] text-zinc-500">Scan to check it is genuine</p>
            <p className="font-mono text-xs font-bold">{job.handover.code}</p>
          </div>
        </header>

        {job.quote.amount != null && (
          <section className="mt-6">
            <h2 className="text-lg font-extrabold">Approved quote</h2>
            <p className="mt-1 text-sm">
              {formatGhs(job.quote.amount)}
              {job.quote.approvedName ? `, approved by ${job.quote.approvedName} on ${date(job.quote.approvedAt)}` : ""}
            </p>
            {job.extras.filter((x) => x.status === "approved").map((x) => (
              <p key={x.id} className="text-sm text-zinc-700">
                Approved extra: {x.text}
                {x.amount != null ? ` (${formatGhs(x.amount)})` : ""}
              </p>
            ))}
          </section>
        )}

        <section className="mt-6">
          <h2 className="text-lg font-extrabold">Circuits tested</h2>
          {job.tests.length ? (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                <thead className="bg-zinc-100">
                  <tr>
                    <th className={cell}>Circuit</th>
                    <th className={cell}>Breaker</th>
                    <th className={cell}>Insulation (MΩ)</th>
                    <th className={cell}>Earth loop (Ω)</th>
                    <th className={cell}>RCD trip (ms)</th>
                    <th className={cell}>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {job.tests.map((t, i) => (
                    <tr key={i}>
                      <td className={cell}>{t.circuit}</td>
                      <td className={cell}>{t.breaker}</td>
                      <td className={cell}>{t.insulation}</td>
                      <td className={cell}>{t.earthLoop}</td>
                      <td className={cell}>{t.rcdMs}</td>
                      <td className={`${cell} font-bold`}>{t.result === "pass" ? "PASS" : t.result === "fix" ? "FIX" : "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-1 text-sm text-zinc-600">No circuit tests apply to this job.</p>
          )}
        </section>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <section>
            <h2 className="text-lg font-extrabold">Work done</h2>
            <p className="mt-1 whitespace-pre-line text-sm">{job.workDone}</p>
          </section>
          <section>
            <h2 className="text-lg font-extrabold">Not done / advice</h2>
            <p className="mt-1 whitespace-pre-line text-sm">{job.advice || "Nothing further at this time."}</p>
          </section>
        </div>

        {job.photos.length > 0 && (
          <section className="mt-6">
            <h2 className="text-lg font-extrabold">Photos: before, during, after</h2>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {[...before, ...after].slice(0, 12).map((p) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p.url} src={p.url} alt={p.caption || p.stage} className="aspect-[4/3] w-full rounded object-cover" />
              ))}
            </div>
          </section>
        )}

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <section>
            <h2 className="text-lg font-extrabold">Materials and warranties</h2>
            {job.materials.length ? (
              <ul className="mt-1 space-y-1 text-sm">
                {job.materials.map((m, i) => (
                  <li key={i}>
                    {m.name}
                    {m.brand ? `, ${m.brand}` : ""}
                    {m.warranty ? ` (warranty: ${m.warranty})` : ""}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-zinc-600">No new materials were fitted.</p>
            )}
          </section>
          <section>
            <h2 className="text-lg font-extrabold">EELS workmanship warranty</h2>
            <p className="mt-1 text-sm">{job.warranty || "As stated in your approved quote."}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-zinc-600">
              {guarantees.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
            {job.nextService && <p className="mt-2 text-sm font-semibold">Next service date: {job.nextService}</p>}
          </section>
        </div>

        <section className="mt-6">
          <h2 className="text-lg font-extrabold">Safety tips for your home</h2>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
            {SAFETY_TIPS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>

        <footer className="mt-8 grid gap-6 border-t border-zinc-300 pt-5 sm:grid-cols-2">
          <div>
            <p className="text-xs uppercase tracking-wide text-zinc-500">Technician</p>
            <p className="mt-1 font-semibold">{job.technician.name || "EELS technician"}</p>
            <p className="text-sm text-zinc-600">Cert no. {job.technician.certNo || "on file"}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-zinc-500">Customer sign-off</p>
            {job.handover.customerSignedAt ? (
              <p className="mt-1 font-semibold">
                {job.handover.customerName} · {date(job.handover.customerSignedAt)}
              </p>
            ) : (
              <div className="mt-2 rounded-xl bg-ink-900 p-4">
                <SignHandover jobRef={sub.ref} k={k} />
              </div>
            )}
          </div>
        </footer>
        <p className="mt-6 text-xs text-zinc-500">
          Proof for insurers, landlords and future buyers. Check this pack at {site.domain}/verify/{job.handover.code}.
          Questions: {site.phones[0].label} · {site.email}
        </p>
      </article>
    </section>
  );
}
