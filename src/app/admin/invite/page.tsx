import type { Metadata } from "next";
import Link from "next/link";
import { AuthScreen } from "@/components/admin/AuthScreen";

export const metadata: Metadata = { title: "Team portal", robots: { index: false, follow: false } };

/** Shown if the page is reloaded after the one-time link was hidden from the address bar. */
export default function Page() {
  return (
    <AuthScreen title="Open your link again" subtitle="For safety, the link is removed from the address bar once it opens.">
      <p className="text-mist-300">Open the link from your message again, or ask your manager for a new one.</p>
      <Link href="/admin/login" className="mt-4 inline-block font-semibold text-accent-300 hover:underline">
        Back to sign in
      </Link>
    </AuthScreen>
  );
}
