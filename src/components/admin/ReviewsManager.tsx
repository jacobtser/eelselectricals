"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";

export type AskRow = { kind: "job" | "order"; ref: string; display: string; name: string; service: string; when: string };
export type ReviewRow = {
  id: string;
  kind: "job" | "order";
  ref: string;
  service: string;
  status: "requested" | "published" | "hidden";
  requestedAt: string;
  submittedAt: string | null;
  name: string | null;
  area: string | null;
  overall: number | null;
  text: string | null;
  reply: string | null;
  hideReason: string | null;
};

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GH", { dateStyle: "medium" }) : "–");

async function post(body: Record<string, unknown>) {
  const res = await fetch("/api/admin/reviews", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; link?: string; whatsapp?: string | null };
  return { ok: res.ok, ...data };
}

export function ReviewsManager({
  ask,
  rows,
  canModerate,
  serviceLabels,
}: {
  ask: AskRow[];
  rows: ReviewRow[];
  canModerate: boolean;
  serviceLabels: Record<string, string>;
}) {
  const router = useRouter();
  const [links, setLinks] = useState<Record<string, { link: string; whatsapp: string | null }>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<"published" | "requested" | "hidden">("published");

  async function request(r: AskRow) {
    setBusy(r.ref);
    setError(null);
    const res = await post({ action: "request", kind: r.kind, ref: r.ref, service: r.service });
    setBusy(null);
    if (!res.ok || !res.link) setError(res.error ?? "Couldn't make a review link.");
    else setLinks((l) => ({ ...l, [r.ref]: { link: res.link!, whatsapp: res.whatsapp ?? null } }));
  }

  async function act(id: string, body: Record<string, unknown>) {
    setBusy(id);
    setError(null);
    const res = await post({ id, ...body });
    setBusy(null);
    if (!res.ok) setError(res.error ?? "Couldn't save.");
    else router.refresh();
  }

  const list = rows.filter((r) => r.status === tab);

  return (
    <div className="mt-8 space-y-10">
      {error && <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-200">{error}</p>}

      <section>
        <h2 className="font-display text-lg font-bold text-white">Ready to ask</h2>
        <p className="mt-1 text-sm text-mist-400">Finished jobs and delivered orders that haven&apos;t been asked yet. Send the link on WhatsApp, and one reminder after two days if there is no reply.</p>
        {ask.length === 0 ? (
          <p className="mt-3 text-sm text-mist-400">Nothing waiting.</p>
        ) : (
          <ul className="mt-3 divide-y divide-white/5 rounded-2xl border border-white/10">
            {ask.map((r) => (
              <li key={`${r.kind}:${r.ref}`} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                <span className="font-mono text-xs text-mist-400">{r.display}</span>
                <span className="font-medium text-white">{r.name}</span>
                <span className="text-mist-400">{serviceLabels[r.service] ?? r.service}</span>
                <span className="text-mist-500">{date(r.when)}</span>
                <span className="ml-auto flex items-center gap-3">
                  {links[r.ref] ? (
                    <>
                      {links[r.ref].whatsapp && (
                        <a href={links[r.ref].whatsapp!} target="_blank" rel="noreferrer" className="font-semibold text-emerald-300 hover:underline">
                          Send on WhatsApp
                        </a>
                      )}
                      <button type="button" onClick={() => navigator.clipboard?.writeText(links[r.ref].link)} className="font-semibold text-accent-300 hover:underline">
                        Copy link
                      </button>
                    </>
                  ) : (
                    <button type="button" disabled={busy === r.ref} onClick={() => request(r)} className="rounded-lg bg-volt-400 px-3 py-1.5 font-bold text-ink-950 disabled:opacity-50">
                      Ask for a review
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="flex flex-wrap items-center gap-2">
          {(["published", "requested", "hidden"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={clsx("rounded-full px-3 py-1.5 text-xs font-semibold ring-1", tab === t ? "bg-volt-400 text-ink-950 ring-volt-400" : "text-mist-300 ring-white/15")}
            >
              {t === "published" ? "Published" : t === "requested" ? "Asked, not answered" : "Hidden"} ({rows.filter((r) => r.status === t).length})
            </button>
          ))}
        </div>
        {list.length === 0 ? (
          <p className="mt-3 text-sm text-mist-400">None.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {list.map((r) => (
              <li key={r.id} className="rounded-2xl border border-white/10 bg-ink-900/60 p-4 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  {r.overall && <span className="font-bold text-amber-300">{"★".repeat(r.overall)}<span className="text-mist-600">{"★".repeat(5 - r.overall)}</span></span>}
                  <span className="text-white">{r.name ?? "Not answered yet"}{r.area ? `, ${r.area}` : ""}</span>
                  <span className="text-mist-400">{r.service}</span>
                  <span className="font-mono text-xs text-mist-500">{r.ref}</span>
                  <span className="ml-auto text-xs text-mist-500">{r.status === "requested" ? `Asked ${date(r.requestedAt)}` : date(r.submittedAt)}</span>
                </div>
                {r.text && <p className="mt-2 whitespace-pre-line text-mist-100">{r.text}</p>}
                {r.hideReason && <p className="mt-2 text-xs text-red-300">Hidden: {r.hideReason}</p>}
                {r.reply && <p className="mt-2 rounded-lg bg-white/5 p-2 text-mist-200"><b className="text-white">Your reply:</b> {r.reply}</p>}
                {canModerate && r.status !== "requested" && (
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <textarea
                      value={replies[r.id] ?? r.reply ?? ""}
                      onChange={(e) => setReplies((x) => ({ ...x, [r.id]: e.target.value }))}
                      rows={2}
                      maxLength={1000}
                      aria-label="Public reply"
                      placeholder="Public reply (polite, no private details)"
                      className="min-w-[16rem] flex-1 rounded-lg border border-white/10 bg-ink-950/70 p-2 text-sm text-white focus:border-volt-400/70 focus:outline-none"
                    />
                    <button type="button" disabled={busy === r.id} onClick={() => act(r.id, { action: "reply", reply: replies[r.id] ?? r.reply ?? "" })} className="rounded-lg bg-volt-400 px-3 py-2 font-bold text-ink-950 disabled:opacity-50">
                      Save reply
                    </button>
                    {r.status === "published" ? (
                      <button
                        type="button"
                        disabled={busy === r.id}
                        onClick={() => {
                          const reason = window.prompt("Why hide it? Only for abusive words or private details.");
                          if (reason?.trim()) act(r.id, { action: "hide", reason });
                        }}
                        className="rounded-lg px-3 py-2 font-semibold text-red-200 ring-1 ring-red-400/30"
                      >
                        Hide
                      </button>
                    ) : (
                      <button type="button" disabled={busy === r.id} onClick={() => act(r.id, { action: "show" })} className="rounded-lg px-3 py-2 font-semibold text-mist-100 ring-1 ring-white/15">
                        Show again
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
