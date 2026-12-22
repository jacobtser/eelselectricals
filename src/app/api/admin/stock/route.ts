import { NextResponse } from "next/server";
import { alertOwner, audit, sessionWith } from "@/lib/auth";
import { products, type StockStatus } from "@/lib/products";
import { listCustomProducts } from "@/lib/shop/custom-products";
import { listInventory, saveInventory, type InventoryPatch } from "@/lib/shop/inventory";
import { revalidateShop } from "@/lib/shop/revalidate";
import { fail, readJson, str } from "@/lib/staff/http";

export const runtime = "nodejs";

const staticBySku = new Map(products.map((p) => [p.sku, p]));
const STOCK_VALUES = new Set<StockStatus>(["in", "low", "request", "out"]);

function intOrNull(v: unknown, max = 1_000_000): number | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === "") return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : undefined;
}

function priceOrNull(v: unknown): number | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n < 10_000_000 ? Math.round(n * 100) / 100 : undefined;
}

function stockOrNull(v: unknown): StockStatus | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === "") return null;
  return typeof v === "string" && STOCK_VALUES.has(v as StockStatus) ? (v as StockStatus) : undefined;
}

/**
 * Save stock, price or shop visibility for items (Shop Link, flow A and B).
 * Body: { rows: [{ sku, onHand?, buffer?, lowLevel?, price?, published?, stockStatus? }] }.
 * Stock counts/status need stock edit rights; price and visibility need product edit rights.
 */
export async function POST(req: Request) {
  const parsed = await readJson(req);
  if (!parsed.ok) return parsed.res;
  const stockSession = await sessionWith("stock", "edit");
  const productSession = await sessionWith("products", "edit");
  const session = stockSession ?? productSession;
  if (!session) return fail("You don't have access to stock and prices.", 403);

  const rows = Array.isArray(parsed.body.rows) ? parsed.body.rows.slice(0, 600) : [];
  if (rows.length === 0) return fail("Nothing to save.", 400);
  const [current, custom] = await Promise.all([listInventory(), listCustomProducts()]);
  const customBySku = new Map(custom.map((p) => [p.sku, p]));
  const errors: string[] = [];
  let saved = 0;
  const priceChanges: string[] = [];
  const touchedSlugs = new Set<string>();

  for (const raw of rows as Record<string, unknown>[]) {
    const sku = str(raw.sku, 80).trim();
    const product = staticBySku.get(sku);
    const customProduct = product ? undefined : customBySku.get(sku);
    if (!product && !customProduct) {
      errors.push(`${sku || "(blank)"}: no product with this SKU`);
      continue;
    }
    const patch: InventoryPatch = {};
    const onHand = intOrNull(raw.onHand);
    const buffer = intOrNull(raw.buffer, 10_000);
    const lowLevel = intOrNull(raw.lowLevel, 10_000);
    const price = priceOrNull(raw.price);
    const stockStatus = stockOrNull(raw.stockStatus);
    if (raw.onHand !== undefined && onHand === undefined) errors.push(`${sku}: stock must be a whole number`);
    if (raw.price !== undefined && price === undefined) errors.push(`${sku}: price must be more than 0`);
    if (raw.stockStatus !== undefined && stockStatus === undefined && raw.stockStatus !== null && raw.stockStatus !== "")
      errors.push(`${sku}: stock status must be in, low, request, or out`);
    if (stockSession) {
      if (onHand !== undefined) patch.onHand = onHand;
      if (buffer !== undefined && buffer !== null) patch.buffer = buffer;
      if (lowLevel !== undefined && lowLevel !== null) patch.lowLevel = lowLevel;
      if (stockStatus !== undefined) patch.stockStatus = stockStatus;
    }
    if (productSession) {
      if (price !== undefined) patch.price = price;
      if (typeof raw.published === "boolean") patch.published = raw.published;
    }
    if (Object.keys(patch).length === 0) continue;
    const before = current.get(sku);
    if (patch.price !== undefined && (before?.price ?? null) !== patch.price) {
      const fallbackPrice = product?.price ?? null;
      priceChanges.push(`${sku}: ${before?.price ?? fallbackPrice ?? "on request"} → ${patch.price ?? "on request"}`);
    }
    await saveInventory(sku, patch, session.name);
    touchedSlugs.add(product?.slug ?? customProduct?.slug ?? "");
    saved++;
  }

  if (saved > 0) {
    for (const slug of touchedSlugs) {
      if (slug) revalidateShop(slug);
    }
    if (touchedSlugs.size === 0) revalidateShop();
  }
  if (saved > 0) {
    await audit({ id: session.id, name: session.name }, "Stock and prices changed", `${saved} item(s)`);
  }
  if (priceChanges.length > 0) {
    // Blueprint: the owner hears about price changes straight away.
    await alertOwner(
      `EELS: ${session.name} changed ${priceChanges.length} price(s). ${priceChanges.slice(0, 5).join("; ")}${priceChanges.length > 5 ? " …" : ""}`,
    ).catch(() => {});
  }
  return NextResponse.json({ ok: true, saved, errors });
}
