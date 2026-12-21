import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth";
import { listActivity, listStaff } from "@/lib/staff/store";
import { AdminBar } from "@/components/admin/AdminBar";

export const metadata: Metadata = { title: "Activity log", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const ACTIONS = [
  "Signed in",
  "Signed out",
  "Failed sign-in",
  "Account locked",
  "New device",
  "Invited staff",
  "Invite accepted",
  "Role changed",
  "Access disabled",
  "Second step reset",
  "Signed out all devices",
  "Password changed",
  "Request status changed",
  "Request assigned",
  "Request deleted",
  "Call logged",
  "Customer list exported",
  "Passkey added",
  "Passkey removed",
];

const field =
  "rounded-lg border border-white/10 bg-ink-900/70 px-3 py-2 text-sm text-white focus:border-volt-400/70 focus:outline-none";

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ person?: string; action?: string; from?: string; to?: string }>;
}) {
  const session = await requirePermission("staff", "edit");
  const sp = await searchParams;
  const day = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
  const from = day(sp.from);
  const to = day(sp.to);
  const [entries, staff] = await Promise.all([
    listActivity({
      actorId: sp.person || undefined,
      action: sp.action && ACTIONS.includes(sp.action) ? sp.action : undefined,
      from: from ? `${from}T00:00:00.000Z` : undefined,
      to: to ? `${to}T23:59:59.999Z` : undefined,
    }),
    listStaff(),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <AdminBar session={session} current="/admin/activity" />
      <h1 className="mt-8 font-display text-2xl font-extrabold text-white sm:text-3xl">Activity log</h1>
      <p className="mt-1 text-sm text-mist-400">
        Who did what, when, from which device. Entries cannot be edited or deleted and are kept for 12 months.
        Times are Ghana time.
      </p>

      <form className="mt-6 flex flex-wrap items-end gap-3" action="/admin/activity">
        <label className="text-xs text-mist-400">
          Person
          <select name="person" defaultValue={sp.person ?? ""} className={`${field} mt-1 block`}>
            <option value="">Everyone</option>
            {staff.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-mist-400">
          Action
          <select name="action" defaultValue={sp.action ?? ""} className={`${field} mt-1 block`}>
            <option value="">All actions</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-mist-400">
          From
          <input type="date" name="from" defaultValue={from ?? ""} className={`${field} mt-1 block`} />
        </label>
        <label className="text-xs text-mist-400">
          To
          <input type="date" name="to" defaultValue={to ?? ""} className={`${field} mt-1 block`} />
        </label>
        <button type="submit" className="rounded-lg bg-volt-500 px-4 py-2 text-sm font-bold text-on-accent">
          Filter
        </button>
      </form>

      <div className="mt-5 overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-white/10 text-xs uppercase tracking-wide text-mist-400">
            <tr>
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Who</th>
              <th className="px-4 py-3">What</th>
              <th className="px-4 py-3">Details</th>
              <th className="px-4 py-3">Device</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {entries.map((e) => (
              <tr key={e.id}>
                <td className="whitespace-nowrap px-4 py-2.5 text-mist-300">
                  {new Date(e.at).toLocaleString("en-GB", {
                    timeZone: "Africa/Accra",
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </td>
                <td className="px-4 py-2.5 text-white">{e.actorName}</td>
                <td className="px-4 py-2.5 text-mist-100">{e.action}</td>
                <td className="px-4 py-2.5 text-mist-300">{e.detail}</td>
                <td className="px-4 py-2.5 text-xs text-mist-500">
                  {e.device}
                  {e.ip ? ` · ${e.ip}` : ""}
                </td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-mist-400">
                  Nothing matches these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
