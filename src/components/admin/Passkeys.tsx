"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";

async function post(body: unknown) {
  const res = await fetch("/api/staff/passkey", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok && data.ok === true, data };
}

const noop = () => () => {};
function useSupported() {
  return useSyncExternalStore(noop, () => browserSupportsWebAuthn(), () => false);
}

/** Cancelling the fingerprint prompt is not an error worth showing. */
function friendly(err: unknown): string {
  const name = (err as { name?: string })?.name;
  if (name === "NotAllowedError" || name === "AbortError") return "";
  return "Fingerprint sign-in didn't work on this device. Use your password instead.";
}

/** "Sign in with fingerprint / passkey" on the sign-in screen. */
export function PasskeyLoginButton() {
  const router = useRouter();
  const supported = useSupported();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!supported) return null;

  async function go() {
    setBusy(true);
    setError("");
    try {
      const opts = await post({ step: "login-options" });
      if (!opts.ok) throw new Error(String(opts.data.message));
      const response = await startAuthentication({ optionsJSON: opts.data.options as never });
      const r = await post({ step: "login", response });
      if (!r.ok) {
        setError(String(r.data.message ?? "That didn't work."));
        return;
      }
      router.replace(String(r.data.next ?? "/admin"));
      router.refresh();
    } catch (err) {
      setError(friendly(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-mist-500">
        <span className="h-px flex-1 bg-white/10" /> or <span className="h-px flex-1 bg-white/10" />
      </div>
      <button
        type="button"
        onClick={go}
        disabled={busy}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-6 py-4 text-base font-bold text-white transition-colors hover:border-volt-400/60 disabled:opacity-60"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 text-accent-300" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M12 11v3m-4-2a4 4 0 1 1 8 0v2a8 8 0 0 1-1 4M6 15c0-4 1-9 6-9 2 0 3.5.8 4.5 2M4 13c0-2 .4-4 1.4-5.6M9 20c.6-1.5 1-3.5 1-6a2 2 0 1 1 4 0" />
        </svg>
        {busy ? "Waiting for your fingerprint…" : "Sign in with fingerprint / passkey"}
      </button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}

/** Add and remove passkeys on "My account". */
export function PasskeyManager({
  keys,
}: {
  keys: { id: string; label: string; createdAt: string; lastUsedAt: string | null }[];
}) {
  const router = useRouter();
  const supported = useSupported();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function add() {
    setBusy(true);
    setMessage("");
    try {
      const opts = await post({ step: "register-options" });
      if (!opts.ok) throw new Error(String(opts.data.message));
      const response = await startRegistration({ optionsJSON: opts.data.options as never });
      const r = await post({ step: "register", response });
      setMessage(r.ok ? "Fingerprint sign-in is ready on this device." : String(r.data.message));
      router.refresh();
    } catch (err) {
      const name = (err as { name?: string })?.name;
      setMessage(
        name === "InvalidStateError"
          ? "This device already has a passkey for your account."
          : friendly(err) || "",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Remove this passkey? You can add it again later.")) return;
    setBusy(true);
    await post({ step: "remove", id });
    setBusy(false);
    router.refresh();
  }

  return (
    <div>
      <ul className="divide-y divide-white/5 rounded-2xl border border-white/10">
        {keys.length === 0 && (
          <li className="px-4 py-4 text-sm text-mist-400">No passkeys yet.</li>
        )}
        {keys.map((k) => (
          <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
            <span>
              <span className="text-white">{k.label}</span>
              <span className="block text-xs text-mist-500">
                Added {new Date(k.createdAt).toLocaleDateString("en-GB", { timeZone: "Africa/Accra", dateStyle: "medium" })}
                {k.lastUsedAt
                  ? ` · last used ${new Date(k.lastUsedAt).toLocaleDateString("en-GB", { timeZone: "Africa/Accra", dateStyle: "medium" })}`
                  : ""}
              </span>
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => remove(k.id)}
              className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-mist-200 hover:border-red-400/50 hover:text-red-300"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      {supported ? (
        <button
          type="button"
          onClick={add}
          disabled={busy}
          className="mt-3 rounded-lg bg-volt-500 px-4 py-2.5 text-sm font-bold text-on-accent disabled:opacity-60"
        >
          {busy ? "Follow the prompt on your device…" : "Add fingerprint / passkey on this device"}
        </button>
      ) : (
        <p className="mt-3 text-sm text-mist-400">This browser can&apos;t use passkeys. Try your phone&apos;s browser.</p>
      )}
      {message && <p className="mt-2 text-sm text-mist-300">{message}</p>}
    </div>
  );
}
