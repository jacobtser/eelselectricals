import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { AdminBar } from "@/components/admin/AdminBar";
import { WelcomeTour } from "@/components/admin/WelcomeTour";

export const metadata: Metadata = { title: "Deliveries", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const session = await requireAdmin();
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <AdminBar session={session} current="/admin/deliveries" />
      {sp.welcome && <WelcomeTour role={session.role} name={session.name} />}
      <h1 className="mt-6 font-display text-2xl font-extrabold text-white">Deliveries</h1>
      <p className="mt-4 rounded-2xl border border-dashed border-white/15 p-6 text-mist-300">
        Delivery lists, routes and the customer code on delivery need the shop&apos;s order system to record which rider takes each order. That comes with the shop redesign. Until then your manager will send your deliveries on WhatsApp.
      </p>
    </div>
  );
}
