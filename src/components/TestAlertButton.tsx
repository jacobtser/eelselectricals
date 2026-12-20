"use client";

import { useState } from "react";

type AlertOutcome = {
  status: "sent" | "skipped" | "failed";
  channel: string;
  detail?: string;
};

type AlertResponse = {
  ok: boolean;
  message?: string;
  sentAt?: string;
  sms?: AlertOutcome;
  whatsapp?: AlertOutcome;
  email?: AlertOutcome;
};

const statusStyles: Record<AlertOutcome["status"], string> = {
  sent: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30",
  skipped: "bg-amber-500/15 text-amber-300 ring-amber-400/30",
  failed: "bg-red-500/15 text-red-300 ring-red-400/30",
};

const statusLabels: Record<AlertOutcome["status"], string> = {
  sent: "Sent",
  skipped: "Skipped",
  failed: "Failed",
};

function detailFor(outcome: AlertOutcome): string {
  if (outcome.status === "sent") {
    return outcome.channel === "meta"
      ? "Meta WhatsApp Cloud API accepted the message."
      : outcome.channel === "callmebot"
        ? "CallMeBot accepted the message."
        : outcome.channel === "arkesel"
          ? "Arkesel accepted the SMS."
          : outcome.channel === "resend"
            ? "Resend accepted the email."
            : "Accepted by the provider.";
  }
  return outcome.detail || "Not configured yet.";
}

export function TestAlertButton() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AlertResponse | null>(null);

  async function sendAlert() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/test-alert", { method: "POST" });
      const data = (await res.json().catch(() => null)) as AlertResponse | null;
      if (!res.ok || !data?.ok) {
        setResult(null);
        setError(data?.message || "Could not send the test alert. Please try again.");
        return;
      }
      setResult(data);
    } catch {
      setResult(null);
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  const rows: { label: string; outcome?: AlertOutcome }[] = result
    ? [
        { label: "SMS", outcome: result.sms },
        { label: "WhatsApp", outcome: result.whatsapp },
        { label: "Email", outcome: result.email },
      ]
    : [];
  const anySent = rows.some((row) => row.outcome?.status === "sent");

  return (
    <div className="rounded-2xl border border-white/10 bg-ink-900/60 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-extrabold text-white">Test owner alerts</h2>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-mist-400">
            Sends one real test alert through each configured channel. SMS may use 1–2 credits
            and the email goes to the owner mailbox.
          </p>
        </div>
        <button
          type="button"
          onClick={sendAlert}
          disabled={loading}
          className="rounded-lg border border-volt-400/30 bg-volt-500/10 px-4 py-2 text-sm font-semibold text-accent-200 transition-colors hover:border-volt-400/60 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Sending…" : "Send test alert"}
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          {error}
        </p>
      )}

      {result && (
        <div className="mt-4" aria-live="polite">
          <p className="text-sm text-mist-300">
            {anySent
              ? "Test alert sent. Check the sent channels now — if a message does not arrive, review the provider logs."
              : "No channel accepted the test alert yet. Add the missing keys above, redeploy, then test again."}
          </p>
          <ul className="mt-3 space-y-2">
            {rows.map(({ label, outcome }) => (
              <li
                key={label}
                className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-white/10 bg-ink-950/40 px-3.5 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-white">{label}</span>
                  {outcome && (
                    <span className="ml-2 break-words text-mist-400">
                      {detailFor(outcome)}
                    </span>
                  )}
                </div>
                {outcome && (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ring-1 ${statusStyles[outcome.status]}`}
                  >
                    {statusLabels[outcome.status]}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
