"use client";

import { useState } from "react";
import clsx from "clsx";
import type { JobFile, Material, PhotoStage, TestRow } from "@/lib/job-stages";
import { jobStages, photoStages, stageIndex } from "@/lib/job-stages";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/lib/upload-limits";

const input =
  "w-full rounded-lg border border-white/10 bg-ink-900/70 px-3 py-2 text-sm text-white placeholder:text-mist-500 focus:border-volt-400/70 focus:outline-none [&>option]:bg-ink-900";
const label = "mb-1 block text-xs font-semibold uppercase tracking-wide text-mist-400";
const photoNames: Record<PhotoStage, string> = { before: "Before", during: "During", after: "After", board: "Labelled board", fault: "Fault found" };

function Card({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-ink-900/60 p-5">
      <h2 className="font-display text-lg font-extrabold text-white">{title}</h2>
      {hint && <p className="mt-1 text-xs text-mist-400">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Everything staff record on one job: drives the tracker, quote and handover pack. */
export function JobFileEditor({
  submissionId,
  initial,
  canPrice,
  trackerUrl,
  handoverUrl,
  customerPhone,
  customerName,
}: {
  submissionId: string;
  initial: JobFile;
  canPrice: boolean;
  trackerUrl: string | null;
  handoverUrl: string | null;
  customerPhone: string;
  customerName: string;
}) {
  const [job, setJob] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [eta, setEta] = useState(job.eta);
  const [certNo, setCertNo] = useState(job.technician.certNo);
  const [quoteAmount, setQuoteAmount] = useState(job.quote.amount ? String(job.quote.amount) : "");
  const [quoteSummary, setQuoteSummary] = useState(job.quote.summary);
  const [tests, setTests] = useState<TestRow[]>(job.tests.length ? job.tests : []);
  const [materials, setMaterials] = useState<Material[]>(job.materials);
  const [report, setReport] = useState({
    workDone: job.workDone,
    advice: job.advice,
    warranty: job.warranty,
    nextService: job.nextService,
    returnVisit: job.returnVisit,
  });
  const [extra, setExtra] = useState({ text: "", amount: "" });
  const [note, setNote] = useState("");
  const [photoStage, setPhotoStage] = useState<PhotoStage>("during");
  const [caption, setCaption] = useState("");
  const [untested, setUntested] = useState(false);

  async function call(action: string, payload: Record<string, unknown> = {}, okText = "Saved.") {
    setBusy(action);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/jobs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: submissionId, action, ...payload }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; job?: JobFile };
      if (res.ok && data.ok && data.job) {
        setJob(data.job);
        setMsg({ ok: true, text: okText });
        return true;
      }
      setMsg({ ok: false, text: data.message ?? "Couldn't save. Try again." });
      return false;
    } catch {
      setMsg({ ok: false, text: "No connection. Try again when you have signal." });
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function uploadPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    for (const file of files.slice(0, 5)) {
      if (file.size > MAX_UPLOAD_BYTES) {
        setMsg({ ok: false, text: `"${file.name}" is larger than ${MAX_UPLOAD_MB} MB.` });
        continue;
      }
      setBusy("photo");
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body }).catch(() => null);
      const data = (await res?.json().catch(() => ({}))) as { ok?: boolean; files?: { url: string }[]; message?: string } | undefined;
      const url = data?.files?.[0]?.url;
      if (!url) {
        setBusy(null);
        setMsg({ ok: false, text: data?.message ?? "Upload failed. Try again." });
        continue;
      }
      await call("photo-add", { url, stage: photoStage, caption }, "Photo added. The customer can see it now.");
    }
    setCaption("");
  }

  const current = stageIndex(job.stage);
  const waText = trackerUrl
    ? `Hello ${customerName.split(" ")[0]}, this is EELS. You can follow your job, see photos and approve the price here: ${trackerUrl}`
    : "";

  return (
    <div className="space-y-5">
      {msg && (
        <p role="status" className={clsx("sticky top-2 z-10 rounded-xl px-4 py-3 text-sm", msg.ok ? "bg-emerald-500/15 text-emerald-200" : "bg-red-500/15 text-red-200")}>
          {msg.text}
        </p>
      )}

      {trackerUrl && (
        <Card title="Customer's job link" hint="Private link: the customer follows the job, approves the price and signs the handover pack here.">
          <div className="flex flex-wrap gap-2">
            <a
              href={`https://wa.me/${customerPhone.replace(/\D/g, "")}?text=${encodeURIComponent(waText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-wa btn-sm"
            >
              Send on WhatsApp
            </a>
            <button type="button" onClick={() => navigator.clipboard?.writeText(trackerUrl).then(() => setMsg({ ok: true, text: "Link copied." }))} className="btn btn-secondary btn-sm">
              Copy link
            </button>
            <a href={trackerUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
              View as customer
            </a>
          </div>
        </Card>
      )}

      <Card title="Stage" hint="Customers see each step on their tracker as soon as you tap it.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {jobStages.map((s, i) => (
            <button
              key={s.id}
              type="button"
              disabled={busy !== null || s.id === "handover"}
              onClick={() => call("stage", { stage: s.id }, `Stage: ${s.label}.`)}
              title={s.id === "handover" ? "Use 'Issue handover pack' below" : undefined}
              className={clsx(
                "rounded-xl px-3 py-3 text-left text-xs font-bold ring-1 transition-colors disabled:cursor-not-allowed",
                i === current ? "bg-volt-500 text-on-accent ring-volt-400" : i < current ? "bg-emerald-500/10 text-emerald-300 ring-emerald-400/25" : "bg-white/5 text-mist-200 ring-white/10 hover:ring-volt-400/50",
              )}
            >
              {i + 1}. {s.label}
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="jf-eta" className={label}>Arrival estimate (say &ldquo;about&rdquo;)</label>
            <div className="flex gap-2">
              <input id="jf-eta" className={input} value={eta} onChange={(e) => setEta(e.target.value)} placeholder="about 20 min" />
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy !== null} onClick={() => call("eta", { eta })}>Save</button>
            </div>
          </div>
          <div>
            <label htmlFor="jf-cert" className={label}>Technician certificate no.</label>
            <div className="flex gap-2">
              <input id="jf-cert" className={input} value={certNo} onChange={(e) => setCertNo(e.target.value)} placeholder="Energy Commission / utility cert" />
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy !== null} onClick={() => call("technician", { certNo })}>Save</button>
            </div>
            <p className="mt-1 text-xs text-mist-500">Technician on the pack: {job.technician.name || "the person this job is assigned to"}</p>
          </div>
        </div>
      </Card>

      <Card title="Quote" hint="No work before the customer approves the price on their tracker.">
        {job.quote.approvedAt ? (
          <p className="text-sm text-emerald-300">
            Approved by {job.quote.approvedName}: GHS {job.quote.amount?.toLocaleString()} · {new Date(job.quote.approvedAt).toLocaleString("en-GB", { timeZone: "Africa/Accra" })}
          </p>
        ) : canPrice ? (
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
              <div>
                <label htmlFor="jf-amount" className={label}>Price (GHS)</label>
                <input id="jf-amount" inputMode="numeric" className={input} value={quoteAmount} onChange={(e) => setQuoteAmount(e.target.value)} />
              </div>
              <div>
                <label htmlFor="jf-summary" className={label}>What it covers</label>
                <textarea id="jf-summary" rows={3} className={input} value={quoteSummary} onChange={(e) => setQuoteSummary(e.target.value)} placeholder="Supply and fit 12-way board, 8 breakers, labels, testing. Warranty 12 months." />
              </div>
            </div>
            <button type="button" className="btn btn-primary btn-sm w-fit" disabled={busy !== null} onClick={() => call("quote", { amount: quoteAmount, summary: quoteSummary }, "Quote sent to the tracker. Send the customer the link.")}>
              {job.quote.sentAt ? "Update quote" : "Send quote"}
            </button>
            {job.quote.sentAt && <p className="text-xs text-amber-300">Waiting for the customer to approve.</p>}
          </div>
        ) : (
          <p className="text-sm text-mist-400">{job.quote.sentAt ? "Quote sent, waiting for the customer." : "Sales or a manager sets the price."}</p>
        )}
      </Card>

      <Card title="Photos" hint="At least six per job: before, during, after and the labelled board. Ask permission; keep faces, house numbers and documents out.">
        <div className="grid gap-3 sm:grid-cols-[160px_1fr_auto]">
          <select aria-label="Photo stage" className={input} value={photoStage} onChange={(e) => setPhotoStage(e.target.value as PhotoStage)}>
            {photoStages.map((s) => (
              <option key={s} value={s}>{photoNames[s]}</option>
            ))}
          </select>
          <input aria-label="Caption" className={input} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Caption (optional)" />
          <label className="btn btn-primary btn-sm cursor-pointer">
            {busy === "photo" || busy === "photo-add" ? "Uploading…" : "Take / add photo"}
            <input type="file" accept="image/*" capture="environment" multiple className="sr-only" onChange={uploadPhotos} />
          </label>
        </div>
        <p className="mt-2 text-xs text-mist-500">{job.photos.length} photo{job.photos.length === 1 ? "" : "s"} on this job.</p>
        {job.photos.length > 0 && (
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {job.photos.map((p) => (
              <li key={p.url} className="text-xs text-mist-400">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={p.caption || photoNames[p.stage]} className="aspect-[4/3] w-full rounded-lg object-cover" />
                <span className="mt-1 block">{photoNames[p.stage]}{p.caption ? ` · ${p.caption}` : ""}</span>
                <span className="mt-1 flex gap-3">
                  <button type="button" className="text-red-300 hover:underline" onClick={() => call("photo-remove", { url: p.url }, "Photo removed.")}>Remove</button>
                  {canPrice && (
                    <button type="button" className="text-accent-300 hover:underline" onClick={() => call("photo-publish", { url: p.url, publish: !p.publish }, p.publish ? "Removed from the public gallery." : "Shown on the service page gallery.")}>
                      {p.publish ? "Unpublish" : "Publish to gallery"}
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Test results" hint="One row per circuit. Customers see results as you save them.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs uppercase text-mist-400">
              <tr>
                <th className="pb-2 pr-2">Circuit</th>
                <th className="pb-2 pr-2">Breaker (A)</th>
                <th className="pb-2 pr-2">Insulation (MΩ)</th>
                <th className="pb-2 pr-2">Earth loop (Ω)</th>
                <th className="pb-2 pr-2">RCD (ms)</th>
                <th className="pb-2 pr-2">Result</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {tests.map((t, i) => (
                <tr key={i}>
                  {(["circuit", "breaker", "insulation", "earthLoop", "rcdMs"] as const).map((f) => (
                    <td key={f} className="pb-2 pr-2">
                      <input aria-label={`${f} row ${i + 1}`} className={input} value={t[f]} onChange={(e) => setTests((rows) => rows.map((r, j) => (j === i ? { ...r, [f]: e.target.value } : r)))} />
                    </td>
                  ))}
                  <td className="pb-2 pr-2">
                    <select aria-label={`Result row ${i + 1}`} className={input} value={t.result} onChange={(e) => setTests((rows) => rows.map((r, j) => (j === i ? { ...r, result: e.target.value as TestRow["result"] } : r)))}>
                      <option value="">Pending</option>
                      <option value="pass">Pass</option>
                      <option value="fix">Fix</option>
                    </select>
                  </td>
                  <td className="pb-2">
                    <button type="button" aria-label={`Remove row ${i + 1}`} className="text-mist-400 hover:text-red-300" onClick={() => setTests((rows) => rows.filter((_, j) => j !== i))}>×</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-2 flex gap-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTests((rows) => [...rows, { circuit: "", breaker: "", insulation: "", earthLoop: "", rcdMs: "", result: "" }])}>+ Add circuit</button>
          <button type="button" className="btn btn-primary btn-sm" disabled={busy !== null} onClick={() => call("tests", { tests }, "Test results saved.")}>Save results</button>
        </div>
      </Card>

      <Card title="Materials fitted" hint="Brands and warranties go into the handover pack.">
        {materials.map((m, i) => (
          <div key={i} className="mb-2 grid grid-cols-[1fr_120px_120px_auto] gap-2">
            {(["name", "brand", "warranty"] as const).map((f) => (
              <input key={f} aria-label={`${f} ${i + 1}`} placeholder={f === "name" ? "Item" : f === "brand" ? "Brand" : "Warranty"} className={input} value={m[f]} onChange={(e) => setMaterials((rows) => rows.map((r, j) => (j === i ? { ...r, [f]: e.target.value } : r)))} />
            ))}
            <button type="button" aria-label={`Remove item ${i + 1}`} className="text-mist-400 hover:text-red-300" onClick={() => setMaterials((rows) => rows.filter((_, j) => j !== i))}>×</button>
          </div>
        ))}
        <div className="flex gap-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMaterials((rows) => [...rows, { name: "", brand: "", warranty: "" }])}>+ Add item</button>
          <button type="button" className="btn btn-primary btn-sm" disabled={busy !== null} onClick={() => call("materials", { materials }, "Materials saved.")}>Save materials</button>
        </div>
      </Card>

      <Card title="Extra work" hint="If you find more to do, ask here. Nothing extra starts until the customer approves on their tracker.">
        <div className="grid gap-2 sm:grid-cols-[1fr_140px_auto]">
          <input aria-label="Extra work" className={input} value={extra.text} onChange={(e) => setExtra((x) => ({ ...x, text: e.target.value }))} placeholder="Replace burnt neutral bar in the board" />
          <input aria-label="Extra price (GHS)" inputMode="numeric" className={input} value={extra.amount} onChange={(e) => setExtra((x) => ({ ...x, amount: e.target.value }))} placeholder="GHS" />
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy !== null} onClick={async () => (await call("extra", extra, "Sent to the customer for approval.")) && setExtra({ text: "", amount: "" })}>Ask customer</button>
        </div>
        {job.extras.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {job.extras.map((x) => (
              <li key={x.id} className={x.status === "approved" ? "text-emerald-300" : x.status === "declined" ? "text-mist-500 line-through" : "text-amber-300"}>
                {x.status === "pending" ? "Waiting" : x.status === "approved" ? "Approved" : "Declined"}: {x.text}
                {x.amount != null ? ` (GHS ${x.amount})` : ""}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Work report">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="jf-done" className={label}>Work done</label>
            <textarea id="jf-done" rows={4} className={input} value={report.workDone} onChange={(e) => setReport((r) => ({ ...r, workDone: e.target.value }))} />
          </div>
          <div>
            <label htmlFor="jf-advice" className={label}>Not done / advice</label>
            <textarea id="jf-advice" rows={4} className={input} value={report.advice} onChange={(e) => setReport((r) => ({ ...r, advice: e.target.value }))} />
          </div>
          <div>
            <label htmlFor="jf-warranty" className={label}>Workmanship warranty</label>
            <input id="jf-warranty" className={input} value={report.warranty} onChange={(e) => setReport((r) => ({ ...r, warranty: e.target.value }))} placeholder="12 months on workmanship" />
          </div>
          <div>
            <label htmlFor="jf-next" className={label}>Next service date</label>
            <input id="jf-next" type="date" className={input} value={report.nextService} onChange={(e) => setReport((r) => ({ ...r, nextService: e.target.value }))} />
          </div>
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm text-mist-300">
          <input type="checkbox" checked={report.returnVisit} onChange={(e) => setReport((r) => ({ ...r, returnVisit: e.target.checked }))} className="h-4 w-4 accent-volt-500" />
          A second visit was needed to finish this job
        </label>
        <button type="button" className="btn btn-primary btn-sm mt-3" disabled={busy !== null} onClick={() => call("report", report, "Report saved.")}>Save report</button>
      </Card>

      <Card title="Handover pack" hint="Built from this job file: quote, tests, photos, materials, warranty. The customer signs it on their phone.">
        {job.handover.issuedAt ? (
          <div className="space-y-2 text-sm">
            <p className="text-emerald-300">Issued {new Date(job.handover.issuedAt).toLocaleString("en-GB", { timeZone: "Africa/Accra" })} · code {job.handover.code}</p>
            <p className="text-mist-300">{job.handover.customerSignedAt ? `Signed by ${job.handover.customerName}.` : "Waiting for the customer to sign."}</p>
            {handoverUrl && <a href={handoverUrl} target="_blank" rel="noopener noreferrer" className="link-accent">Open the pack</a>}
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy !== null} onClick={() => call("handover", { untested: true }, "Pack updated with the latest details.")}>Re-issue with latest details</button>
          </div>
        ) : (
          <div className="space-y-3">
            {job.photos.length < 6 && <p className="text-xs text-amber-300">Only {job.photos.length} photos so far. Aim for six or more.</p>}
            {job.tests.length === 0 && (
              <label className="flex items-center gap-2 text-sm text-mist-300">
                <input type="checkbox" checked={untested} onChange={(e) => setUntested(e.target.checked)} className="h-4 w-4 accent-volt-500" />
                No circuit tests apply to this job (for example drawings only)
              </label>
            )}
            <button type="button" className="btn btn-primary btn-sm" disabled={busy !== null} onClick={() => call("handover", { untested }, "Handover pack issued. The customer can open and sign it now.")}>
              Issue handover pack
            </button>
          </div>
        )}
      </Card>

      <Card title="Messages with the customer">
        {job.notes.length > 0 && (
          <ul className="mb-3 space-y-2">
            {job.notes.map((n, i) => (
              <li key={i} className={clsx("rounded-lg p-3 text-sm", n.from === "team" ? "bg-volt-500/10 text-mist-100" : "bg-white/5 text-mist-200")}>
                <span className="block text-xs text-mist-400">{n.from === "team" ? n.name : `Customer (${n.name})`} · {new Date(n.at).toLocaleString("en-GB", { timeZone: "Africa/Accra" })}</span>
                {n.text}
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2">
          <input aria-label="Message to the customer" className={input} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Shown on the customer's tracker" />
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy !== null} onClick={async () => (await call("note", { text: note }, "Message added to the tracker.")) && setNote("")}>Send</button>
        </div>
      </Card>
    </div>
  );
}
