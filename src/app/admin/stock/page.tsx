import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth";
import { AdminBar } from "@/components/admin/AdminBar";
import { WelcomeTour } from "@/components/admin/WelcomeTour";
import { StockTable, type StockRow } from "@/components/admin/StockTable";
import { products } from "@/lib/products";
import { listCustomProducts } from "@/lib/shop/custom-products";
import { availableFrom, heldUnits, HOLD_MINUTES, listInventory, recentMovements } from "@/lib/shop/inventory";
import { can } from "@/lib/staff/roles";

export const metadata: Metadata = { title: "Stock and prices", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const session = await requirePermission("stock", "view");
  const sp = await searchParams;
  const [inventory, held, movements, custom] = await Promise.all([
    listInventory(),
    heldUnits(),
    recentMovements(60),
    listCustomProducts(),
  ]);
  const names = new Map<string, string>([
    ...products.map((p) => [p.sku, p.name] as const),
    ...custom.map((c) => [c.sku, c.name] as const),
  ]);

  const rows: StockRow[] = [
    ...products.map((p) => {
      const inv = inventory.get(p.sku);
      const h = held.get(p.sku) ?? 0;
      return {
        sku: p.sku,
        slug: p.slug,
        name: p.name,
        category: p.category,
        cataloguePrice: p.price,
        onHand: inv?.onHand ?? null,
        held: h,
        available: availableFrom(inv, h),
        buffer: inv?.buffer ?? 0,
        lowLevel: inv?.lowLevel ?? 5,
        price: inv?.price ?? null,
        published: inv?.published ?? true,
        stockStatus: inv?.stockStatus ?? (p.stock === "in" || p.stock === "low" || p.stock === "request" || p.stock === "out" ? p.stock : null),
        updatedAt: inv?.updatedAt ?? null,
      };
    }),
    ...custom.map((p) => {
      const inv = inventory.get(p.sku);
      const h = held.get(p.sku) ?? 0;
      return {
        sku: p.sku,
        slug: p.slug,
        name: p.name,
        category: p.category,
        cataloguePrice: null,
        onHand: inv?.onHand ?? null,
        held: h,
        available: availableFrom(inv, h),
        buffer: inv?.buffer ?? 0,
        lowLevel: inv?.lowLevel ?? 5,
        price: inv?.price ?? null,
        published: inv?.published ?? true,
        stockStatus: inv?.stockStatus ?? p.stock ?? null,
        updatedAt: inv?.updatedAt ?? null,
      };
    }),
  ];
  const counted = rows.filter((r) => r.onHand !== null).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <AdminBar session={session} current="/admin/stock" />
      {sp.welcome && <WelcomeTour role={session.role} name={session.name} />}
      <h1 className="mt-6 font-display text-2xl font-extrabold text-white sm:text-3xl">Stock and prices</h1>
      <p className="mt-2 max-w-3xl text-sm text-mist-400">
        One list for the shop and the workshop, matched by SKU. Set each item as <span className="text-mist-200">In stock, Low stock, On request or Out of stock</span>,
        or enter an exact count. Counted {counted} of {rows.length} items. An item
        with no count uses the status you choose here. Once you enter a count, the shop shows live stock (on hand, minus
        items held for customers who are paying, minus the buffer). Items are held for {HOLD_MINUTES} minutes while a
        customer pays, and taken off the count when the payment is confirmed.
      </p>
      <StockTable
        rows={rows}
        canStock={can(session.role, "stock", "edit")}
        canPrice={can(session.role, "products", "edit")}
      />
      <section className="mt-10">
        <h2 className="font-display text-lg font-bold text-white">Recent stock changes</h2>
        {movements.length === 0 ? (
          <p className="mt-2 text-sm text-mist-400">No changes yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-ink-900/70 text-xs uppercase tracking-wider text-mist-400">
                <tr>
                  <th className="px-3 py-2">When</th>
                  <th className="px-3 py-2">Item</th>
                  <th className="px-3 py-2 text-right">Change</th>
                  <th className="px-3 py-2">Why</th>
                  <th className="px-3 py-2">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {movements.map((m, i) => (
                  <tr key={`${m.sku}-${m.at}-${i}`}>
                    <td className="whitespace-nowrap px-3 py-2 text-mist-400">
                      {new Date(m.at).toLocaleString("en-GH", { dateStyle: "medium", timeStyle: "short" })}
                    </td>
                    <td className="px-3 py-2 text-mist-100">
                      {names.get(m.sku) ?? m.sku} <span className="font-mono text-xs text-mist-500">{m.sku}</span>
                    </td>
                    <td className={`px-3 py-2 text-right font-semibold ${m.change < 0 ? "text-red-300" : "text-emerald-300"}`}>
                      {m.change > 0 ? `+${m.change}` : m.change}
                    </td>
                    <td className="px-3 py-2 text-mist-200">
                      {m.reason}
                      {m.ref ? <span className="ml-1 font-mono text-xs text-mist-500">{m.ref}</span> : null}
                    </td>
                    <td className="px-3 py-2 text-mist-400">{m.by ?? "Shop"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
