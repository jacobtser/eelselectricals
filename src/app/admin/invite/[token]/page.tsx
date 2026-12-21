import type { Metadata } from "next";
import { AuthScreen } from "@/components/admin/AuthScreen";
import { NewPasswordForm } from "@/components/admin/AuthForms";
import { getStaff, peekToken } from "@/lib/staff/store";
import { sha256 } from "@/lib/staff/crypto";
import { roleLabels } from "@/lib/staff/roles";

export const metadata: Metadata = { title: "Join the EELS team portal", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await peekToken(sha256(token), "invite");
  const user = t ? await getStaff(t.userId) : null;
  if (!user || user.status !== "invited") {
    return (
      <AuthScreen title="This invite has expired" subtitle="Invite links work once and last 48 hours.">
        <p className="text-mist-300">Ask your manager to send you a new invite.</p>
      </AuthScreen>
    );
  }
  return (
    <AuthScreen
      title={`Welcome, ${user.name.split(" ")[0]}`}
      subtitle={`You've been added as ${roleLabels[user.role]}. Set your password, then add your phone's authenticator app.`}
    >
      <NewPasswordForm token={token} mode="invite" />
    </AuthScreen>
  );
}
