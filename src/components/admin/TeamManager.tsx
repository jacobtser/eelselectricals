"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { roleLabels, type Role } from "@/lib/staff/roles";
import { WhatsAppIcon } from "@/components/Icons";

export type TeamRow = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  status: "active" | "invited" | "disabled";
  lastActiveAt: string | null;
  twoStep: boolean;
  locked: boolean;
  manageable: boolean;
};

const input =
  "w-full rounded-lg border border-white/10 bg-ink-900/70 px-3 py-2.5 text-sm text-white placeholder:text-mist-500 focus:border-volt-400/70 focus:outline-none";

function ago(iso: string | null): string {
  if (!iso) return "Never";
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (mins < 2) return "Now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.round(hrs / 24);
  return days === 1 ? "Yesterday" : `${days} days ago`;
}

type LinkResult = { name: string; link: string; emailed: boolean; whatsapp: string };

export function TeamManager({ rows, assignable }: { rows: TeamRow[]; assignable: Role[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [showInvite, setShowInvite] = useState(false);
  const [form, setForm] = useState<{ name: string; phone: string; email: string; role: string }>({
    name: "",
    phone: "",
    email: "",
    role: assignable.includes("sales") ? "sales" : (assignable[0] ?? ""),
  });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<LinkResult | null>(null);
  const [menu, setMenu] = useState<string | null>(null);

  const visible = rows.filter(
    (r) =>
      (!roleFilter || r.role === roleFilter) &&
      (!q.trim() || `${r.name} ${r.email} ${r.phone}`.toLowerCase().includes(q.trim().toLowerCase())),
  );

  /** Sensitive changes need the password again; send people to confirm first. */
  function needsRecheck(status: number, message: string) {
    if (status === 428 || message === "recheck") {
      router.push(`/admin/confirm?next=${encodeURIComponent("/admin/team")}`);
      return true;
    }
    return false;
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setBusy("invite");
    setError("");
    try {
      const res = await fetch("/api/staff/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok || !data.ok) {
        if (needsRecheck(res.status, String(data.message))) return;
        setError(String(data.message ?? "Couldn't send the invite."));
        return;
      }
      setResult({
        name: form.name,
        link: String(data.link),
        emailed: Boolean(data.emailed),
        whatsapp: String(data.whatsapp),
      });
      setForm((f) => ({ ...f, name: "", phone: "", email: "" }));
      setShowInvite(false);
      router.refresh();
    } catch {
      setError("No connection. Try again.");
    } finally {
      setBusy("");
    }
  }

  async function act(row: TeamRow, action: string, role?: string) {
    if (action === "disable" && !window.confirm(`Disable access for ${row.name} now? Every session ends at once. History is kept.`)) return;
    setBusy(row.id);
    setError("");
    setMenu(null);
    try {
      const res = await fetch("/api/staff/team", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, action, role }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok || !data.ok) {
        if (needsRecheck(res.status, String(data.message))) return;
        setError(String(data.message ?? "That didn't work."));
        return;
      }
      if (data.link) {
        setResult({
          name: row.name,
          link: String(data.link),
          emailed: Boolean(data.emailed),
          whatsapp: String(data.whatsapp),
        });
      }
      router.refresh();
    } catch {
      setError("No connection. Try again.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <input
          className={clsx(input, "max-w-xs")}
          placeholder="Search staff…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search staff"
        />
        <select
          className={clsx(input, "max-w-[12rem]")}
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          aria-label="Filter by role"
        >
          <option value="">All roles</option>
          {Object.entries(roleLabels).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        {assignable.length > 0 && (
          <button
            type="button"
            onClick={() => setShowInvite((v) => !v)}
            className="ml-auto rounded-lg bg-volt-500 px-4 py-2.5 text-sm font-bold text-on-accent"
          >
            + Invite staff
          </button>
        )}
      </div>

      {showInvite && (
        <form
          onSubmit={invite}
          className="mt-4 grid gap-3 rounded-2xl border border-white/10 bg-ink-900/60 p-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.3fr_1fr_auto]"
        >
          <input className={input} placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <input className={input} type="tel" placeholder="Phone (WhatsApp)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
          <input className={input} type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <select className={input} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} aria-label="Role">
            {assignable.map((r) => (
              <option key={r} value={r}>
                {roleLabels[r]}
              </option>
            ))}
          </select>
          <button type="submit" disabled={busy === "invite"} className="rounded-lg bg-volt-500 px-4 py-2.5 text-sm font-bold text-on-accent disabled:opacity-60">
            {busy === "invite" ? "Sending…" : "Send invite"}
          </button>
          <p className="text-xs text-mist-500 sm:col-span-2 lg:col-span-5">
            The invite link works once and expires in 48 hours.
          </p>
        </form>
      )}

      {result && (
        <div className="mt-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-5 text-sm" role="status">
          <p className="font-semibold text-emerald-200">
            Link ready for {result.name}.{" "}
            {result.emailed ? "It was also sent by email." : "Email isn't set up, so send it on WhatsApp."}
          </p>
          <p className="mt-2 break-all rounded-lg bg-ink-950/60 px-3 py-2 font-mono text-xs text-mist-200">{result.link}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={result.whatsapp} target="_blank" rel="noopener noreferrer" className="btn btn-wa btn-sm">
              <WhatsAppIcon className="h-4 w-4" /> Send on WhatsApp
            </a>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void navigator.clipboard?.writeText(result.link)}>
              Copy link
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setResult(null)}>
              Done
            </button>
          </div>
          <p className="mt-2 text-xs text-mist-400">This link is shown only now. Anyone with it can use it once.</p>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </p>
      )}

      <div className="mt-5 overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-white/10 text-xs uppercase tracking-wide text-mist-400">
            <tr>
              <th className="px-4 py-3">Staff member</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Last active</th>
              <th className="px-4 py-3">2-step</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {visible.map((r) => (
              <tr key={r.id} className={clsx(r.status === "disabled" && "opacity-60")}>
                <td className="px-4 py-3">
                  <div className="font-semibold text-white">{r.name}</div>
                  <div className="text-xs text-mist-500">{r.email}</div>
                </td>
                <td className="px-4 py-3">
                  {r.manageable && r.status !== "disabled" ? (
                    <select
                      value={r.role}
                      disabled={busy === r.id}
                      onChange={(e) => void act(r, "role", e.target.value)}
                      className="rounded-lg border border-white/10 bg-ink-900 px-2 py-1.5 text-sm text-white"
                      aria-label={`Role for ${r.name}`}
                    >
                      {assignable.map((x) => (
                        <option key={x} value={x}>
                          {roleLabels[x]}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-mist-200">{roleLabels[r.role]}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-mist-300" suppressHydrationWarning>
                  {ago(r.lastActiveAt)}
                </td>
                <td className="px-4 py-3">
                  <span className={r.twoStep ? "text-emerald-300" : "text-amber-300"}>{r.twoStep ? "On" : "Off"}</span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={clsx(
                      "pill ring-1",
                      r.status === "active" && !r.locked && "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30",
                      r.status === "active" && r.locked && "bg-amber-500/15 text-amber-300 ring-amber-400/30",
                      r.status === "invited" && "bg-volt-500/15 text-accent-300 ring-volt-400/30",
                      r.status === "disabled" && "bg-red-500/15 text-red-300 ring-red-400/30",
                    )}
                  >
                    {r.status === "active" ? (r.locked ? "Locked" : "Active") : r.status === "invited" ? "Invited" : "Disabled"}
                  </span>
                </td>
                <td className="relative px-4 py-3 text-right">
                  {r.manageable ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setMenu(menu === r.id ? null : r.id)}
                        disabled={busy === r.id}
                        aria-expanded={menu === r.id}
                        aria-label={`Actions for ${r.name}`}
                        className="rounded-lg border border-white/10 px-3 py-1.5 text-mist-200 hover:border-volt-400/50"
                      >
                        {busy === r.id ? "…" : "•••"}
                      </button>
                      {menu === r.id && (
                        <div className="absolute right-4 top-12 z-10 w-56 overflow-hidden rounded-xl border border-white/10 bg-ink-900 text-left shadow-2xl">
                          {r.status === "active" && (
                            <>
                              {r.locked && <MenuItem onClick={() => act(r, "unlock")}>Unlock account</MenuItem>}
                              <MenuItem onClick={() => act(r, "reset-link")}>Send password reset link</MenuItem>
                              <MenuItem onClick={() => act(r, "reset-2fa")}>Reset 2-step</MenuItem>
                              <MenuItem onClick={() => act(r, "sign-out-all")}>Sign out all devices</MenuItem>
                              <MenuItem danger onClick={() => act(r, "disable")}>Disable access now</MenuItem>
                            </>
                          )}
                          {r.status === "invited" && (
                            <>
                              <MenuItem onClick={() => act(r, "new-invite")}>Send a new invite link</MenuItem>
                              <MenuItem danger onClick={() => act(r, "disable")}>Cancel invite</MenuItem>
                            </>
                          )}
                          {r.status === "disabled" && <MenuItem onClick={() => act(r, "enable")}>Restore access</MenuItem>}
                        </div>
                      )}
                    </>
                  ) : (
                    <span className="text-xs text-mist-500">—</span>
                  )}
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-mist-400">
                  No staff match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-mist-500">
        Disabling ends every session at once and keeps all history. Role changes, resets and invites ask for your
        password again.
      </p>
    </div>
  );
}

function MenuItem({
  children,
  onClick,
  danger,
}: {
  children: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        "block w-full px-4 py-2.5 text-left text-sm hover:bg-white/5",
        danger ? "text-red-300" : "text-mist-100",
      )}
    >
      {children}
    </button>
  );
}
