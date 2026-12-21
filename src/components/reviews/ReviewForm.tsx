"use client";

import { useState } from "react";
import clsx from "clsx";

type Aspect = { id: string; label: string };

function StarPicker({ label, value, onChange, size = "lg" }: { label: string; value: number; onChange: (n: number) => void; size?: "lg" | "sm" }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n === 1 ? "" : "s"}`}
          onClick={() => onChange(n)}
          className={clsx("rounded transition-transform hover:scale-110", n <= value ? "text-amber-300" : "text-mist-600")}
        >
          <svg viewBox="0 0 20 20" className={size === "lg" ? "h-9 w-9" : "h-6 w-6"} fill="currentColor" aria-hidden="true">
            <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9L10 1.5z" />
          </svg>
        </button>
      ))}
    </div>
  );
}

const input =
  "w-full rounded-xl border border-white/10 bg-ink-900/70 px-3.5 py-3 text-base text-white placeholder:text-mist-500 focus:border-volt-400/70 focus:outline-none sm:text-sm";

export function ReviewForm({
  token,
  aspects,
  firstName,
  googleReviewUrl,
}: {
  token: string;
  aspects: Aspect[];
  firstName: string;
  googleReviewUrl: string | null;
}) {
  const [overall, setOverall] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [name, setName] = useState(firstName);
  const [area, setArea] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!overall) {
      setError("Please choose an overall star rating.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, overall, aspects: scores, name, area, text }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) setError(data.message ?? "Couldn't send your review. Please try again.");
      else setDone(true);
    } catch {
      setError("Couldn't reach us. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="text-center">
        <p className="font-display text-2xl font-extrabold text-white">Thank you!</p>
        <p className="mt-2 text-mist-300">Your review is now on our reviews page. It helps other customers and helps us improve.</p>
        {googleReviewUrl && overall >= 4 && (
          <p className="mt-4 text-sm text-mist-300">
            If you have a minute, you can also{" "}
            <a href={googleReviewUrl} target="_blank" rel="noreferrer" className="font-semibold text-accent-300 hover:underline">
              share it on Google
            </a>
            .
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div>
        <p className="font-semibold text-white">Overall, how did we do?</p>
        <div className="mt-2">
          <StarPicker label="Overall rating" value={overall} onChange={setOverall} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {aspects.map((a) => (
          <div key={a.id}>
            <p className="text-sm text-mist-200">{a.label}</p>
            <div className="mt-1">
              <StarPicker size="sm" label={a.label} value={scores[a.id] ?? 0} onChange={(n) => setScores((s) => ({ ...s, [a.id]: n }))} />
            </div>
          </div>
        ))}
      </div>
      <label className="block">
        <span className="text-sm text-mist-200">Tell us about it (optional)</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={2000} className={clsx(input, "mt-1")} placeholder="What went well, and what could be better?" />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm text-mist-200">First name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required className={clsx(input, "mt-1")} autoComplete="given-name" />
        </label>
        <label className="block">
          <span className="text-sm text-mist-200">Area (optional)</span>
          <input value={area} onChange={(e) => setArea(e.target.value)} maxLength={60} className={clsx(input, "mt-1")} placeholder="For example, East Legon" />
        </label>
      </div>
      <p className="text-xs text-mist-400">We show only your first name and area. Please don&apos;t include phone numbers or addresses in your review.</p>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary w-full sm:w-auto disabled:opacity-50">
        {busy ? "Sending…" : "Send my review"}
      </button>
    </form>
  );
}
