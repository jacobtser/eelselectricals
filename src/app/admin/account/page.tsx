import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { getStaff, listDevices, listPasskeys } from "@/lib/staff/store";
import { PasskeyManager } from "@/components/admin/Passkeys";
import { roleLabels } from "@/lib/staff/roles";
import { AdminBar } from "@/components/admin/AdminBar";

export const metadata: Metadata = { title: "My account", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const session = await requireAdmin();
  const [user, devices, passkeys] = await Promise.all([
    getStaff(session.id),
    listDevices(session.id),
    listPasskeys(session.id),
  ]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <AdminBar session={session} current="/admin/account" />
      <h1 className="mt-8 font-display text-2xl font-extrabold text-white sm:text-3xl">My account</h1>

      <dl className="mt-6 grid gap-3 rounded-2xl border border-white/10 bg-ink-900/60 p-5 text-sm sm:grid-cols-2">
        <Row label="Name" value={session.name} />
        <Row label="Role" value={roleLabels[session.role]} />
        <Row label="Email" value={session.email} />
        <Row label="Phone" value={session.phone || "—"} />
        <Row label="Second step" value={user?.totpEnabled ? "On (authenticator app)" : "Off"} />
        <Row label="Backup codes left" value={String(user?.backupCodeHashes.length ?? 0)} />
      </dl>

      <h2 className="mt-8 font-display text-lg font-bold text-white">Fingerprint / passkey sign-in</h2>
      <p className="mt-1 text-sm text-mist-400">
        The quickest way in: touch the fingerprint sensor or use face unlock, with no password or code to type.
      </p>
      <div className="mt-3">
        <PasskeyManager
          keys={passkeys.map((k) => ({ id: k.id, label: k.label, createdAt: k.createdAt, lastUsedAt: k.lastUsedAt }))}
        />
      </div>

      <h2 className="mt-8 font-display text-lg font-bold text-white">Trusted phones</h2>
      <p className="mt-1 text-sm text-mist-400">
        These phones skip the code for 30 days. Ask your manager to remove them if a phone is lost; it
        happens at once.
      </p>
      <ul className="mt-3 divide-y divide-white/5 rounded-2xl border border-white/10">
        {devices.length === 0 && <li className="px-4 py-4 text-sm text-mist-400">No trusted phones.</li>}
        {devices.map((d) => (
          <li key={d.id} className="flex flex-wrap justify-between gap-2 px-4 py-3 text-sm">
            <span className="text-white">{d.label}</span>
            <span className="text-mist-400">
              Trusted until{" "}
              {new Date(d.expiresAt).toLocaleDateString("en-GB", { timeZone: "Africa/Accra", dateStyle: "medium" })}
            </span>
          </li>
        ))}
      </ul>

      <h2 className="mt-8 font-display text-lg font-bold text-white">Lost phone or forgotten password?</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-mist-300">
        <li>Tell your manager straight away. They can sign out all your devices and reset your second step.</li>
        <li>Use a backup code to sign in if you don&apos;t have your phone.</li>
        <li>
          To change your password, sign out and use “Forgot password?” on the sign-in screen.
        </li>
      </ul>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-mist-500">{label}</dt>
      <dd className="mt-0.5 text-mist-100">{value}</dd>
    </div>
  );
}
