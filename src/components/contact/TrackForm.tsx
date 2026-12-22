"use client";

import { useState } from "react";
import clsx from "clsx";
import { normalizeGhanaPhone, stages } from "@/lib/contact";
import { site, waLink } from "@/lib/site";
import { CheckIcon, SearchIcon, WhatsAppIcon } from "@/components/Icons";

type Result = {
  ref: string;
  stageIndex: number;
  stage: string;
  note: string | null;
  updatedAt: string;
  solar: boolean;
  /** shop orders show their own steps */
  steps?: string[];
  /** Private link to the live job tracker (service requests only). */
  jobUrl?: string | null;
};

const inputBase =
  "w-full rounded-xl border border-white/10 bg-ink-900/70 px-3.5 py-3 text-base text-white placeholder:text-mist-500 focus:border-volt-400/70 focus:outline-none sm:text-sm";

export function TrackForm({ initialRef = "", compact }: { initialRef?: string; compact?: boolean }) {
  const [ref, setRef] = useState(initialRef);
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setResult(null);
    if (ref.trim().length < 6) return setError("Enter your reference number.");
    if (phone.replace(/\D/g, "").length < 7) return setError("Enter the phone number you used.");
    setLoading(true);
    try {
      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref: ref.trim(), phone }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        result?: Result;
      };
      if (res.ok && data.ok && data.result) setResult(data.result);
      else setError(data.message ?? "Couldn't check that right now. Please try again.");
    } catch {
      setError("No connection. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <form onSubmit={onSubmit} noValidate className={clsx("grid gap-3", !compact && "sm:grid-cols-[1fr_1fr_auto]")}>
        <label className="block">
          <span className="sr-only">Reference number</span>
          <input
            className={clsx(inputBase, "font-mono uppercase")}
            placeholder="EELS-261221-014"
            value={ref}
            onChange={(e) => setRef(e.target.value)}
            autoCapitalize="characters"
            spellCheck={false}
          />
        </label>
        <label className="block">
          <span className="sr-only">Phone number</span>
          <input
            className={inputBase}
            type="tel"
            inputMode="tel"
            placeholder="Phone number you used"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            onBlur={() => {
              const n = normalizeGhanaPhone(phone);
              if (n) setPhone(n);
            }}
            autoComplete="tel"
          />
        </label>
        <button type="submit" disabled={loading} className="btn btn-primary">
          <SearchIcon className="h-4 w-4" /> {loading ? "Checking…" : "Track"}
        </button>
      </form>

      {error && (
        <p className="mt-3 text-sm text-red-300" role="alert">
          {error}
        </p>
      )}

      {result && (
        <div className="mt-5 rounded-2xl border border-white/10 bg-ink-950/60 p-5" role="status">
          <p className="text-sm text-mist-400">
            <span className="font-mono text-mist-200">{result.ref}</span> · updated{" "}
            {new Date(result.updatedAt).toLocaleString("en-GB", {
              timeZone: "Africa/Accra",
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
          <p className="mt-1 font-display text-xl font-extrabold text-white">{result.stage}</p>
          {result.note && <p className="mt-1 text-sm text-mist-300">{result.note}</p>}
          {result.stageIndex >= 0 && (
            <ol className={clsx("mt-4 grid gap-2", result.steps ? "sm:grid-cols-4" : "sm:grid-cols-6")}>
              {(result.steps ?? stages).map((s, i, list) => {
                const done = i < result.stageIndex || (i === result.stageIndex && i === list.length - 1);
                const current = i === result.stageIndex;
                return (
                  <li
                    key={s}
                    className={clsx(
                      "flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold ring-1 sm:flex-col sm:text-center",
                      current
                        ? "bg-volt-500/15 text-accent-300 ring-volt-400/40"
                        : done
                          ? "bg-emerald-500/10 text-emerald-300 ring-emerald-400/25"
                          : "bg-white/5 text-mist-500 ring-white/10",
                    )}
                    aria-current={current ? "step" : undefined}
                  >
                    {done ? (
                      <CheckIcon className="h-4 w-4 shrink-0" />
                    ) : (
                      <span className="grid h-4 w-4 shrink-0 place-items-center">{i + 1}</span>
                    )}
                    {s}
                  </li>
                );
              })}
            </ol>
          )}
          {result.jobUrl && (
            <a href={result.jobUrl} className="btn btn-primary btn-sm mt-4">
              Open live job tracker: photos, quote, test results
            </a>
          )}
          <a
            href={waLink(
              `Hello ${site.shortName}, I'm asking about ${result.ref}.`,
              result.solar ? site.solarEv.whatsapp : site.whatsapp,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="link-accent mt-4 flex text-sm"
          >
            <WhatsAppIcon className="h-4 w-4" /> Ask about this request on WhatsApp
          </a>
        </div>
      )}
    </div>
  );
}
