import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getPending } from "@/lib/auth";
import { AuthScreen } from "@/components/admin/AuthScreen";
import { VerifyForm } from "@/components/admin/AuthForms";

export const metadata: Metadata = { title: "Second step", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function VerifyPage() {
  const pending = await getPending();
  if (!pending || pending.purpose !== "verify") redirect("/admin/login");
  return (
    <AuthScreen
      title="Second step"
      subtitle="Enter the 6-digit code from your authenticator app."
      footer={
        <p>
          Lost your phone and your backup codes? Ask your manager to reset your second step.{" "}
          <Link href="/admin/login" className="text-accent-300 hover:underline">
            Back to sign in
          </Link>
        </p>
      }
    >
      <VerifyForm />
    </AuthScreen>
  );
}
