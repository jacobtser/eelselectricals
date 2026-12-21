import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { enrollmentDetails } from "@/lib/staff/flow";
import { AuthScreen } from "@/components/admin/AuthScreen";
import { EnrollForm } from "@/components/admin/AuthForms";
import { getPending } from "@/lib/auth";
import { getStaff } from "@/lib/staff/store";

export const metadata: Metadata = { title: "Turn on second step", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function TwoStepPage() {
  const details = await enrollmentDetails();
  if (!details.ok) redirect("/admin/login");
  const pending = await getPending();
  const user = pending ? await getStaff(pending.userId) : null;
  return (
    <AuthScreen
      title="Turn on your second step"
      subtitle={`Hello ${details.name}. A code from your phone keeps your account safe even if someone learns your password.`}
    >
      <EnrollForm secret={details.secret} url={details.url} account={user?.email ?? ""} />
    </AuthScreen>
  );
}
