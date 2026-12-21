import type { Metadata } from "next";
import Link from "next/link";
import { AuthScreen } from "@/components/admin/AuthScreen";
import { NewPasswordForm } from "@/components/admin/AuthForms";
import { peekToken } from "@/lib/staff/store";
import { sha256 } from "@/lib/staff/crypto";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const valid = await peekToken(sha256(token), "reset");
  return (
    <AuthScreen title="Choose a new password" subtitle="After this you confirm with your second step.">
      {valid ? (
        <NewPasswordForm token={token} mode="reset" />
      ) : (
        <div className="space-y-4">
          <p className="text-mist-300">This link has expired or was already used. Links work once and last 15 minutes.</p>
          <Link href="/admin/forgot" className="font-semibold text-accent-300 hover:underline">
            Send a new link
          </Link>
        </div>
      )}
    </AuthScreen>
  );
}
