import { NextResponse } from "next/server";
import { liveCatalog } from "@/lib/shop/inventory";

/** Live price and stock for the items in a cart. Read-only. */
export async function GET(req: Request) {
  const slugs = (new URL(req.url).searchParams.get("slugs") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 100);
  const live = await liveCatalog();
  const items = slugs.map((slug) => {
    const p = live.get(slug);
    return p
      ? {
          slug,
          published: true,
          price: p.price,
          stock: p.stock,
          stockLeft: p.stockLeft ?? null,
          // Full product lets the cart render admin-added goods that are not in products.ts.
          product: p,
        }
      : { slug, published: false, price: null, stock: "out", stockLeft: null };
  });
  return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
}
