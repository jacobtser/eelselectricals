"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";

type Base = { jobRef: string; k: string };

const input =
  "w-full rounded-xl border border-white/10 bg-ink-900/70 px-3.5 py-2.5 text-base text-white placeholder:text-mist-500 focus:border-volt-400/70 focus:outline-none sm:text-sm";

function useJobAction({ jobRef, k }: Base) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function run(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/job", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref: jobRef, k, action, ...extra }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; url?: string };
      setMsg({ ok: Boolean(data.ok), text: data.message ?? "Something went wrong. Please call us." });
      if (data.ok && data.url) window.location.href = data.url;
      else if (data.ok) router.refresh();
      return Boolean(data.ok);
    } catch {
      setMsg({ ok: false, text: "No connection. Please try again." });
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, msg, run };
}

function Msg({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null;
  return (
    <p role="status" className={clsx("mt-2 text-sm", msg.ok ? "text-emerald-300" : "text-red-300")}>
      {msg.text}
    </p>
  );
}

/** "I approve this quote": typed name, so the approval is on record. */
export function ApproveQuote(props: Base) {
  const { busy, msg, run } = useJobAction(props);
  const [name, setName] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run("approve-quote", { name });
      }}
      className="mt-4"
    >
      <label htmlFor="approve-name" className="block text-sm text-mist-300">
        Type your name to approve this price
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input id="approve-name" className={input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        <button type="submit" disabled={busy} className="btn btn-primary shrink-0 disabled:opacity-60">
          {busy ? "Saving…" : "Approve quote"}
        </button>
      </div>
      <Msg msg={msg} />
    </form>
  );
}

export function ExtraDecision(props: Base & { id: string }) {
  const { busy, msg, run } = useJobAction(props);
  return (
    <div>
      <div className="mt-3 flex gap-2">
        <button type="button" disabled={busy} onClick={() => run("extra", { id: props.id, decision: "approve" })} className="btn btn-primary btn-sm disabled:opacity-60">
          Approve extra work
        </button>
        <button type="button" disabled={busy} onClick={() => run("extra", { id: props.id, decision: "decline" })} className="btn btn-secondary btn-sm disabled:opacity-60">
          Decline
        </button>
      </div>
      <Msg msg={msg} />
    </div>
  );
}

export function NoteForm(props: Base) {
  const { busy, msg, run } = useJobAction(props);
  const [text, setText] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (await run("note", { text })) setText("");
      }}
    >
      <label htmlFor="job-note" className="block text-sm text-mist-300">
        Pause or ask a question
      </label>
      <textarea id="job-note" rows={3} className={clsx(input, "mt-2 resize-y")} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Please don't drill on the kitchen wall" />
      <button type="submit" disabled={busy} className="btn btn-secondary btn-sm mt-2 disabled:opacity-60">
        {busy ? "Sending…" : "Send to the team"}
      </button>
      <Msg msg={msg} />
    </form>
  );
}

export function RateJob(props: Base) {
  const { busy, msg, run } = useJobAction(props);
  return (
    <div>
      <button type="button" disabled={busy} onClick={() => run("review")} className="btn btn-primary btn-sm disabled:opacity-60">
        {busy ? "Opening…" : "Rate this job"}
      </button>
      <Msg msg={msg} />
    </div>
  );
}

export function SignHandover(props: Base) {
  const { busy, msg, run } = useJobAction(props);
  const [name, setName] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run("sign", { name });
      }}
      className="print:hidden"
    >
      <label htmlFor="sign-name" className="block text-sm text-mist-300">
        Customer sign-off: type your name to confirm you received this pack
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input id="sign-name" className={input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        <button type="submit" disabled={busy} className="btn btn-primary shrink-0 disabled:opacity-60">
          {busy ? "Saving…" : "Sign"}
        </button>
      </div>
      <Msg msg={msg} />
    </form>
  );
}

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn btn-secondary btn-sm print:hidden">
      Save as PDF / print
    </button>
  );
}
