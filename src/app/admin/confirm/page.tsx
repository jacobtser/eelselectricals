import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { AuthScreen } from "@/components/admin/AuthScreen";
import { RecheckForm } from "@/components/admin/AuthForms";

export const metadata: Metadata = { title: "Confirm it's you", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Password again before sensitive actions such as exporting customers. */
export default async function ConfirmPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  // Only same-site paths, so this page can't be used to send people elsewhere.
  const next = sp.next && /^\/(admin|api\/admin)\/?[\w\-/?=&]*$/.test(sp.next) ? sp.next : "/admin";
  return (
    <AuthScreen title="Confirm it's you" subtitle="Enter your password again for this action.">
      <RecheckForm next={next} />
    </AuthScreen>
  );
}
