import type { Metadata } from "next";
import { AuthScreen } from "@/components/admin/AuthScreen";
import { ForgotForm } from "@/components/admin/AuthForms";

export const metadata: Metadata = { title: "Reset password", robots: { index: false, follow: false } };

export default function ForgotPage() {
  return (
    <AuthScreen title="Reset your password" subtitle="Enter your work email and we'll send you a link.">
      <ForgotForm />
    </AuthScreen>
  );
}
