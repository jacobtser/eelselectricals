/**
 * Shop Link, built on the site's own stack (blueprint option A).
 *
 * The admin "Stock and prices" screen is the business engine: it holds the
 * master copy of stock, price and whether an item shows in the shop. The
 * catalogue in products.ts stays the product list; this file lays live values
 * on top of it, matched by SKU. Anything not yet set here keeps today's value,
 * so nothing changes for customers until staff enter real numbers.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { getSql, listProductImages } from "@/lib/db";
import { products, type Product, type StockStatus } from "@/lib/products";
import {
  customProductToProduct,
  readCustomProducts,
  type CustomProductRecord,
} from "./custom-products";
import { CacheTags, cachedRead, expireCache } from "@/lib/public-cache";

export type InventoryRow = {
  sku: string;
  /** units on hand; null = not counted yet (shop keeps the manual/catalogue stock label) */
  onHand: number | null;
  /** units held back to cover counting mistakes */
  buffer: number;
  /** at or below this many available, the shop shows "Only N left" */
  lowLevel: number;
  /** GHS; null = keep the catalogue price */
  price: number | null;
  published: boolean;
  /** Manual stock label used when there is no live count. */
  stockStatus: StockStatus | null;
  updatedAt: string;
  updatedBy: string | null;
};

export type Movement = {
  sku: string;
  change: number;
  reason: string;
  ref: string | null;
  by: string | null;
  at: string;
};

/** How long items stay held for a customer who has started paying. */
export const HOLD_MINUTES = 15;

const DEFAULTS = { buffer: 0, lowLevel: 5, published: true };

declare global {
  var __eelsInventoryReady: boolean | undefined;
}

type Sql = NonNullable<Awaited<ReturnType<typeof getSql>>>;

async function ensureTables(sql: Sql) {
  if (globalThis.__eelsInventoryReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS inventory (
      sku text PRIMARY KEY,
      on_hand integer,
      buffer integer NOT NULL DEFAULT 0,
      low_level integer NOT NULL DEFAULT 5,
      price numeric(12,2),
      published boolean NOT NULL DEFAULT true,
      updated_at timestamptz NOT NULL DEFAULT now(),
      updated_by text
    )
  `;
  await sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS stock_status text`;
  await sql`
    CREATE TABLE IF NOT EXISTS stock_reservations (
      id bigserial PRIMARY KEY,
      order_ref text NOT NULL,
      sku text NOT NULL,
      qty integer NOT NULL,
      state text NOT NULL DEFAULT 'held',
      expires_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS stock_reservations_ref ON stock_reservations (order_ref)`;
  await sql`
    CREATE TABLE IF NOT EXISTS stock_movements (
      id bigserial PRIMARY KEY,
      sku text NOT NULL,
      change integer NOT NULL,
      reason text NOT NULL,
      ref text,
      by text,
      at timestamptz NOT NULL DEFAULT now()
    )
  `;
  globalThis.__eelsInventoryReady = true;
}

/* ------------------------- local file fallback ---------------------------- */

const DATA_DIR = path.join(process.cwd(), ".data");
const FILE = path.join(DATA_DIR, "inventory.json");

type FileStore = {
  inventory: InventoryRow[];
  reservations: { orderRef: string; sku: string; qty: number; state: string; expiresAt: string }[];
  movements: Movement[];
};

async function readFile(): Promise<FileStore> {
  try {
    const raw = JSON.parse(await fs.readFile(FILE, "utf8")) as Partial<FileStore>;
    return { inventory: raw.inventory ?? [], reservations: raw.reservations ?? [], movements: raw.movements ?? [] };
  } catch {
    return { inventory: [], reservations: [], movements: [] };
  }
}

async function writeFile(store: FileStore) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(store, null, 2), "utf8");
}

/* --------------------------------- reads ---------------------------------- */

function rowFromSql(r: Record<string, unknown>): InventoryRow {
  const stockStatusRaw = r.stock_status;
  const stockStatus =
    stockStatusRaw === "in" || stockStatusRaw === "low" || stockStatusRaw === "request" || stockStatusRaw === "out"
      ? stockStatusRaw
      : null;
  return {
    sku: String(r.sku),
    onHand: r.on_hand === null || r.on_hand === undefined ? null : Number(r.on_hand),
    buffer: Number(r.buffer ?? 0),
    lowLevel: Number(r.low_level ?? 5),
    price: r.price === null || r.price === undefined ? null : Number(r.price),
    published: r.published !== false,
    stockStatus,
    updatedAt: new Date(String(r.updated_at)).toISOString(),
    updatedBy: (r.updated_by as string) ?? null,
  };
}

export async function listInventory(): Promise<Map<string, InventoryRow>> {
  const sql = await getSql();
  if (sql) {
    await ensureTables(sql);
    const rows = await sql`SELECT * FROM inventory`;
    return new Map(rows.map((r) => [String(r.sku), rowFromSql(r as Record<string, unknown>)]));
  }
  const store = await readFile();
  return new Map(store.inventory.map((r) => [r.sku, r]));
}

/** Units held for customers who are paying right now, by SKU. */
export async function heldUnits(): Promise<Map<string, number>> {
  const sql = await getSql();
  const out = new Map<string, number>();
  if (sql) {
    await ensureTables(sql);
    const rows = await sql`
      SELECT sku, SUM(qty)::int AS qty FROM stock_reservations
      WHERE state = 'held' AND expires_at > now() GROUP BY sku
    `;
    for (const r of rows) out.set(String(r.sku), Number(r.qty));
    return out;
  }
  const now = Date.now();
  for (const r of (await readFile()).reservations) {
    if (r.state === "held" && Date.parse(r.expiresAt) > now) out.set(r.sku, (out.get(r.sku) ?? 0) + r.qty);
  }
  return out;
}

/** Units a customer can buy now: on hand, minus held, minus the safety buffer. */
export function availableFrom(row: InventoryRow | undefined, held: number): number | null {
  if (!row || row.onHand === null) return null;
  return Math.max(0, row.onHand - held - row.buffer);
}

function overlay(p: Product, row: InventoryRow | undefined, held: number): Product {
  if (!row) return p;
  const available = availableFrom(row, held);
  let stock: StockStatus = row.stockStatus ?? p.stock;
  let stockLeft = p.stockLeft;
  if (available !== null) {
    if (available <= 0) {
      stock = "out";
      stockLeft = undefined;
    } else if (available <= row.lowLevel) {
      stock = "low";
      stockLeft = available;
    } else {
      stock = "in";
      stockLeft = undefined;
    }
  } else if (row.stockStatus) {
    // Manual status with no live count: keep the label clear.
    stockLeft = row.stockStatus === "low" ? p.stockLeft : undefined;
  }
  return { ...p, price: row.price ?? p.price, stock, stockLeft };
}

type Live = { bySlug: Map<string, Product>; at: number };
let cache: Live | null = null;
// While building the static shop pages, reuse one database read for the whole
// worker.
const BUILDING = process.env.NEXT_PHASE === "phase-production-build";
const CACHE_MS = BUILDING ? 30_000 : 0;

type ShopData = {
  inv: [string, InventoryRow][];
  held: [string, number][];
  custom: CustomProductRecord[];
  photos: [string, string][];
};

/** One read of everything the shop lays over the catalogue. Throws if any part fails. */
async function readShopData(): Promise<ShopData> {
  const [inv, held, custom, photos] = await Promise.all([
    listInventory(),
    heldUnits(),
    readCustomProducts(),
    listProductImages(),
  ]);
  return {
    inv: [...inv.entries()],
    held: [...held.entries()],
    custom,
    photos: photos.map((img) => [img.slug, img.url]),
  };
}

/**
 * Public pages share one cached copy of the shop data (see public-cache.ts),
 * so visitors and search engines don't keep the database awake. Staff edits,
 * holds and paid orders clear it at once (expireShopData). A hold that runs
 * out on its own shows as free again at the next hourly refresh; checkout
 * always reads the database directly.
 */
const cachedShopData = cachedRead("shop-data-v1", CacheTags.shop, readShopData);

/** Read each part on its own, so one failing table doesn't hide the rest. */
async function readShopDataSettled(): Promise<ShopData> {
  const out: ShopData = { inv: [], held: [], custom: [], photos: [] };
  const [invRes, heldRes, customRes, photoRes] = await Promise.allSettled([
    listInventory(),
    heldUnits(),
    readCustomProducts(),
    listProductImages(),
  ]);
  if (invRes.status === "fulfilled") out.inv = [...invRes.value.entries()];
  else console.error("[inventory] falling back to catalogue values", invRes.reason);
  if (heldRes.status === "fulfilled") out.held = [...heldRes.value.entries()];
  else console.error("[inventory] could not load held units", heldRes.reason);
  if (customRes.status === "fulfilled") out.custom = customRes.value;
  else console.error("[inventory] could not load custom items", customRes.reason);
  if (photoRes.status === "fulfilled") out.photos = photoRes.value.map((img) => [img.slug, img.url]);
  else console.error("[inventory] could not load product photos", photoRes.reason);
  return out;
}

/** Clear the cached shop data after stock, prices, photos or holds change. */
export function expireShopData() {
  cache = null;
  expireCache(CacheTags.shop);
}

/**
 * Published products with live price and stock. Public pages use the shared
 * cache; pass `fresh: true` where a stale value would matter (payments, admin).
 */
export async function liveCatalog(opts: { fresh?: boolean } = {}): Promise<Map<string, Product>> {
  if (CACHE_MS > 0 && cache && Date.now() - cache.at < CACHE_MS) return cache.bySlug;

  let data: ShopData;
  if (opts.fresh || BUILDING) {
    data = await readShopDataSettled();
  } else {
    try {
      data = await cachedShopData();
    } catch (err) {
      console.error("[inventory] shared shop data unavailable, reading parts directly", err);
      data = await readShopDataSettled();
    }
  }
  const inv = new Map(data.inv);
  const held = new Map(data.held);
  const photos = new Map(data.photos);

  const bySlug = new Map<string, Product>();
  for (const p of products) {
    const row = inv.get(p.sku);
    if (row && !row.published) continue;
    // Photo from the Photos screen, so server-rendered pages (and search data) see it too.
    const photo = photos.get(p.slug);
    const base = photo ? { ...p, image: photo } : p;
    bySlug.set(p.slug, overlay(base, row, held.get(p.sku) ?? 0));
  }
  for (const record of data.custom) {
    const row = inv.get(record.sku);
    if (row && !row.published) continue;
    const base = customProductToProduct(record, photos.get(record.slug) ?? null);
    bySlug.set(record.slug, overlay(base, row, held.get(record.sku) ?? 0));
  }
  if (CACHE_MS > 0) cache = { bySlug, at: Date.now() };
  return bySlug;
}

/** Public map of product slug to photo URL, from the shared cache. */
export async function publicProductPhotos(): Promise<Record<string, string>> {
  let pairs: [string, string][];
  try {
    pairs = (await cachedShopData()).photos;
  } catch (err) {
    console.error("[inventory] shared shop data unavailable for photos", err);
    pairs = (await listProductImages()).map((img) => [img.slug, img.url]);
  }
  return Object.fromEntries(pairs);
}

export async function liveProduct(slug: string): Promise<Product | undefined> {
  return (await liveCatalog()).get(slug);
}

/** Clear the cached catalogue so admin edits show up straight away. */
export function invalidateCatalog() {
  expireShopData();
}

/* --------------------------------- writes --------------------------------- */

export type InventoryPatch = Partial<
  Pick<InventoryRow, "onHand" | "buffer" | "lowLevel" | "price" | "published" | "stockStatus">
>;

export async function saveInventory(
  sku: string,
  patch: InventoryPatch,
  by: string,
  reason = "Edited in Stock and prices",
): Promise<InventoryRow> {
  const current = (await listInventory()).get(sku);
  const next: InventoryRow = {
    sku,
    onHand: current?.onHand ?? null,
    buffer: current?.buffer ?? DEFAULTS.buffer,
    lowLevel: current?.lowLevel ?? DEFAULTS.lowLevel,
    price: current?.price ?? null,
    published: current?.published ?? DEFAULTS.published,
    stockStatus: current?.stockStatus ?? null,
    ...patch,
    updatedAt: new Date().toISOString(),
    updatedBy: by,
  };
  const change = (next.onHand ?? 0) - (current?.onHand ?? 0);
  const counted = patch.onHand !== undefined && patch.onHand !== current?.onHand;

  const sql = await getSql();
  if (sql) {
    await ensureTables(sql);
    await sql`
      INSERT INTO inventory (sku, on_hand, buffer, low_level, price, published, stock_status, updated_at, updated_by)
      VALUES (${sku}, ${next.onHand}, ${next.buffer}, ${next.lowLevel}, ${next.price}, ${next.published}, ${next.stockStatus}, now(), ${by})
      ON CONFLICT (sku) DO UPDATE SET
        on_hand = EXCLUDED.on_hand, buffer = EXCLUDED.buffer, low_level = EXCLUDED.low_level,
        price = EXCLUDED.price, published = EXCLUDED.published, stock_status = EXCLUDED.stock_status,
        updated_at = now(), updated_by = EXCLUDED.updated_by
    `;
    if (counted) {
      await sql`INSERT INTO stock_movements (sku, change, reason, ref, by) VALUES (${sku}, ${change}, ${reason}, ${null}, ${by})`;
    }
  } else {
    const store = await readFile();
    store.inventory = [...store.inventory.filter((r) => r.sku !== sku), next];
    if (counted) store.movements.push({ sku, change, reason, ref: null, by, at: next.updatedAt });
    await writeFile(store);
  }
  invalidateCatalog();
  return next;
}

/** Removes an inventory row (used when a custom item is deleted). */
export async function deleteInventory(sku: string): Promise<void> {
  const sql = await getSql();
  if (sql) {
    await ensureTables(sql);
    await sql`DELETE FROM inventory WHERE sku = ${sku}`;
  } else {
    const store = await readFile();
    store.inventory = store.inventory.filter((r) => r.sku !== sku);
    await writeFile(store);
  }
  invalidateCatalog();
}

export async function recentMovements(limit = 100): Promise<Movement[]> {
  const sql = await getSql();
  if (sql) {
    await ensureTables(sql);
    const rows = await sql`SELECT * FROM stock_movements ORDER BY at DESC LIMIT ${limit}`;
    return rows.map((r) => ({
      sku: String(r.sku),
      change: Number(r.change),
      reason: String(r.reason),
      ref: (r.ref as string) ?? null,
      by: (r.by as string) ?? null,
      at: new Date(String(r.at)).toISOString(),
    }));
  }
  return (await readFile()).movements.slice(-limit).reverse();
}

/* ---------------------------- checkout holds ------------------------------ */

export type Shortfall = { sku: string; wanted: number; available: number };

/**
 * Holds counted stock for an order while the customer pays. Items that are not
 * counted yet are not held. Returns the items that are short, if any; nothing
 * is held then.
 */
export async function holdForOrder(orderRef: string, lines: { sku: string; qty: number }[]): Promise<Shortfall[]> {
  const expires = new Date(Date.now() + HOLD_MINUTES * 60_000).toISOString();
  const sql = await getSql();
  if (sql) {
    await ensureTables(sql);
    const short = await sql.begin(async (tx) => {
      const found: Shortfall[] = [];
      for (const line of lines) {
        // One checkout at a time per item, so the last unit cannot be sold twice.
        await tx`SELECT pg_advisory_xact_lock(hashtext(${"stock:" + line.sku}))`;
        const [row] = await tx`SELECT on_hand, buffer FROM inventory WHERE sku = ${line.sku}`;
        if (!row || row.on_hand === null) continue;
        const [h] = await tx`
          SELECT COALESCE(SUM(qty),0)::int AS qty FROM stock_reservations
          WHERE sku = ${line.sku} AND state = 'held' AND expires_at > now()
        `;
        const available = Math.max(0, Number(row.on_hand) - Number(h.qty) - Number(row.buffer));
        if (available < line.qty) {
          found.push({ sku: line.sku, wanted: line.qty, available });
          continue;
        }
        await tx`
          INSERT INTO stock_reservations (order_ref, sku, qty, expires_at)
          VALUES (${orderRef}, ${line.sku}, ${line.qty}, ${expires})
        `;
      }
      if (found.length) throw Object.assign(new Error("short"), { found });
      return found;
    }).catch((err: unknown) => {
      if (err && typeof err === "object" && "found" in err) return (err as { found: Shortfall[] }).found;
      throw err;
    });
    invalidateCatalog();
    return short;
  }

  const store = await readFile();
  const inv = new Map(store.inventory.map((r) => [r.sku, r]));
  const now = Date.now();
  const found: Shortfall[] = [];
  for (const line of lines) {
    const row = inv.get(line.sku);
    if (!row || row.onHand === null) continue;
    const held = store.reservations
      .filter((r) => r.sku === line.sku && r.state === "held" && Date.parse(r.expiresAt) > now)
      .reduce((n, r) => n + r.qty, 0);
    const available = Math.max(0, row.onHand - held - row.buffer);
    if (available < line.qty) found.push({ sku: line.sku, wanted: line.qty, available });
  }
  if (found.length === 0) {
    for (const line of lines) {
      const row = inv.get(line.sku);
      if (!row || row.onHand === null) continue;
      store.reservations.push({ orderRef, sku: line.sku, qty: line.qty, state: "held", expiresAt: expires });
    }
    await writeFile(store);
  }
  invalidateCatalog();
  return found;
}

/**
 * Payment confirmed: the order's units leave stock for good. Safe to call
 * twice; every hold not already taken is used, even one whose time ran out or
 * that was let go after a failed try, because the money has now arrived.
 */
export async function commitOrderStock(orderRef: string): Promise<void> {
  const sql = await getSql();
  if (sql) {
    await ensureTables(sql);
    await sql.begin(async (tx) => {
      const held = await tx`
        UPDATE stock_reservations SET state = 'done'
        WHERE order_ref = ${orderRef} AND state IN ('held', 'expired', 'released')
        RETURNING sku, qty
      `;
      for (const r of held) {
        await tx`UPDATE inventory SET on_hand = on_hand - ${Number(r.qty)}, updated_at = now() WHERE sku = ${String(r.sku)} AND on_hand IS NOT NULL`;
        await tx`INSERT INTO stock_movements (sku, change, reason, ref, by) VALUES (${String(r.sku)}, ${-Number(r.qty)}, 'Online order paid', ${orderRef}, 'Shop')`;
      }
    });
    invalidateCatalog();
    return;
  }
  const store = await readFile();
  for (const r of store.reservations) {
    if (r.orderRef !== orderRef || r.state === "done") continue;
    r.state = "done";
    const row = store.inventory.find((x) => x.sku === r.sku);
    if (row && row.onHand !== null) row.onHand -= r.qty;
    store.movements.push({ sku: r.sku, change: -r.qty, reason: "Online order paid", ref: orderRef, by: "Shop", at: new Date().toISOString() });
  }
  await writeFile(store);
  invalidateCatalog();
}

/** Payment failed or the order was cancelled before payment: let the units go. */
export async function releaseOrderStock(orderRef: string): Promise<void> {
  const sql = await getSql();
  if (sql) {
    await ensureTables(sql);
    await sql`UPDATE stock_reservations SET state = 'released' WHERE order_ref = ${orderRef} AND state = 'held'`;
    invalidateCatalog();
    return;
  }
  const store = await readFile();
  for (const r of store.reservations) if (r.orderRef === orderRef && r.state === "held") r.state = "released";
  await writeFile(store);
  invalidateCatalog();
}

/** Returned or cancelled after payment: put the units back on the shelf. */
export async function restockOrder(orderRef: string, lines: { sku: string; qty: number }[], by: string): Promise<void> {
  const inv = await listInventory();
  for (const line of lines) {
    const row = inv.get(line.sku);
    if (!row || row.onHand === null) continue;
    await saveInventory(line.sku, { onHand: row.onHand + line.qty }, by, `Returned to stock (${orderRef})`);
  }
}
