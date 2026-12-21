import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth";
import { listStaff } from "@/lib/staff/store";
import {
  assignableRoles,
  matrixText,
  moduleLabels,
  roleLabels,
  roles,
  type Module,
} from "@/lib/staff/roles";
import { AdminBar } from "@/components/admin/AdminBar";
import { TeamManager, type TeamRow } from "@/components/admin/TeamManager";

export const metadata: Metadata = { title: "Team and access", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const modules: Module[] = ["orders", "quotes", "products", "stock", "customers", "reports", "staff", "settings"];

function isLocked(until: string | null): boolean {
  return Boolean(until && Date.parse(until) > Date.now());
}

export default async function TeamPage() {
  const session = await requirePermission("staff", "edit");
  const staff = await listStaff();
  const rows: TeamRow[] = staff.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    status: u.status,
    lastActiveAt: u.lastActiveAt,
    twoStep: u.totpEnabled,
    locked: isLocked(u.lockedUntil),
    manageable:
      u.id !== session.id && (session.role === "owner" || (session.role === "manager" && u.role !== "owner")),
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <AdminBar session={session} current="/admin/team" />
      <h1 className="mt-8 font-display text-2xl font-extrabold text-white sm:text-3xl">Team and access</h1>
      <p className="mt-1 text-sm text-mist-400">
        One person, one account. Everyone sees only what their job needs.
      </p>
      <div className="mt-6">
        <TeamManager rows={rows} assignable={assignableRoles(session.role)} />
      </div>

      <details className="mt-10 rounded-2xl border border-white/10 bg-ink-900/40 p-5">
        <summary className="cursor-pointer font-semibold text-white">What each role can do</summary>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="text-mist-400">
              <tr>
                <th className="py-2 pr-3">Role</th>
                {modules.map((m) => (
                  <th key={m} className="py-2 pr-3">
                    {moduleLabels[m]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-mist-200">
              {roles.map((r) => (
                <tr key={r}>
                  <td className="py-2 pr-3 font-semibold text-white">{roleLabels[r]}</td>
                  {modules.map((m) => (
                    <td key={m} className="py-2 pr-3">
                      {matrixText[r][m]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-mist-500">
          Owner, Manager and Accountant use the second step on every sign-in; everyone else on every new device.
        </p>
      </details>
    </div>
  );
}
