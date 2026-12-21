import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPending } from "@/lib/auth";
import { countStaff } from "@/lib/staff/store";
import { AuthScreen } from "@/components/admin/AuthScreen";
import { SetupForm } from "@/components/admin/AuthForms";

export const metadata: Metadata = { title: "Set up the team portal", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** One-time screen: replaces the shared "admin" login with a real Owner account. */
export default async function SetupPage() {
  const pending = await getPending();
  if (!pending || pending.purpose !== "setup" || (await countStaff()) > 0) redirect("/admin/login");
  return (
    <AuthScreen
      title="Create the Owner account"
      subtitle="This replaces the shared admin login. After this, everyone signs in with their own account."
    >
      <SetupForm />
    </AuthScreen>
  );
}
