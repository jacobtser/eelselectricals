import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { AdminBar } from "@/components/admin/AdminBar";
import { WelcomeTour } from "@/components/admin/WelcomeTour";

export const metadata: Metadata = { title: "Stock", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const session = await requireAdmin();
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <AdminBar session={session} current="/admin/stock" />
      {sp.welcome && <WelcomeTour role={session.role} name={session.name} />}
      <h1 className="mt-6 font-display text-2xl font-extrabold text-white">Stock</h1>
      <p className="mt-4 rounded-2xl border border-dashed border-white/15 p-6 text-mist-300">
        Scanning barcodes and counting stock need a stock list with quantities per shelf. The shop doesn&apos;t keep stock numbers yet; that comes with the shop redesign. Until then, record counts the way you do today.
      </p>
    </div>
  );
}
