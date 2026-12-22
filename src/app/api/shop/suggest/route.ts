import { NextResponse } from "next/server";
import { products, type Product } from "@/lib/products";
import { suggest } from "@/lib/shop/catalog";
import { liveCatalog } from "@/lib/shop/inventory";

const staticSlugs = new Set(products.map((p) => p.slug));

/** Search-box suggestions: products, departments and brands. Read-only. */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 80);
  let extras: Product[] = [];
  try {
    const live = await liveCatalog();
    extras = [...live.values()].filter((p) => !staticSlugs.has(p.slug));
  } catch {
    /* suggestions still work from the catalogue */
  }
  return NextResponse.json(
    { suggestions: suggest(q, extras) },
    { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } },
  );
}
