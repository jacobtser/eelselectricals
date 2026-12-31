import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { homeFor } from "@/lib/staff/roles";
import { AuthScreen } from "@/components/admin/AuthScreen";
import { LoginForm } from "@/components/admin/AuthForms";
import { PasskeyLoginButton } from "@/components/admin/Passkeys";

export const metadata: Metadata = {
  title: "Team Login",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  // If the database can't be reached, still show the form: signing in then
  // explains that sign-in is paused, instead of the whole page failing.
  const session = await getSession().catch((err) => {
    console.error("[login] could not check the current session", err);
    return null;
  });
  if (session) redirect(homeFor(session.role));

  return (
    <AuthScreen
      title="Welcome back"
      subtitle="Sign in to your EELS workspace"
      footer={<p>Need access? Ask your manager to send an invite.</p>}
    >
      <LoginForm />
      <PasskeyLoginButton />
    </AuthScreen>
  );
}
