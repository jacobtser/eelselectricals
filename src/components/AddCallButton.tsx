"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PhoneIcon } from "./Icons";

const input =
  "w-full rounded-lg border border-white/10 bg-ink-900/70 px-3 py-2 text-sm text-white placeholder:text-mist-500 focus:border-volt-400/70 focus:outline-none";

/** Lets staff log a phone call so it joins the same request list. */
export function AddCallButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [details, setDetails] = useState("");
  const [kind, setKind] = useState<"contact" | "quote">("contact");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, details, kind }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setError(data.message ?? "Couldn't save the call.");
        return;
      }
      setName("");
      setPhone("");
      setDetails("");
      setOpen(false);
      router.refresh();
    } catch {
      setError("No connection. Try again.");
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3.5 py-2 text-sm font-medium text-mist-100 transition-colors hover:border-volt-400/50"
      >
        <PhoneIcon className="h-4 w-4 text-accent-300" /> Add call
      </button>
    );
  }

  return (
    <form
      onSubmit={save}
      className="mt-4 grid w-full gap-3 rounded-xl border border-white/10 bg-ink-900/60 p-4 sm:grid-cols-[1fr_1fr_2fr_auto_auto]"
    >
      <input className={input} placeholder="Caller name" value={name} onChange={(e) => setName(e.target.value)} />
      <input
        className={input}
        type="tel"
        placeholder="Phone"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />
      <input
        className={input}
        placeholder="What they need"
        value={details}
        onChange={(e) => setDetails(e.target.value)}
      />
      <select className={input} value={kind} onChange={(e) => setKind(e.target.value as "contact" | "quote")}>
        <option value="contact">Message</option>
        <option value="quote">Quote</option>
      </select>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-volt-500 px-3.5 py-2 text-sm font-bold text-on-accent disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-lg border border-white/10 px-3 py-2 text-sm text-mist-300"
        >
          Cancel
        </button>
      </div>
      {error && <p className="text-sm text-red-300 sm:col-span-5">{error}</p>}
    </form>
  );
}
