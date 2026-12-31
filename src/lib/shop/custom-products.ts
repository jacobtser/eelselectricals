import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { getSql } from "@/lib/db";
import {
  categories,
  products,
  type CategoryId,
  type Product,
  type ProductArt,
  type StockStatus,
} from "@/lib/products";

/* -------------------------------------------------------------------------- */
/* Custom goods added from the team portal                                    */
/*                                                                            */
/* The built-in catalogue in products.ts stays the base list. Items the owner */
/* adds at /admin/items live here (Postgres on Vercel, JSON locally) and are   */
/* merged into the live shop catalogue by inventory.ts. Price and stock are   */
/* held in the inventory table like every other item, matched by SKU.         */
/* -------------------------------------------------------------------------- */

export type CustomProductRecord = {
  slug: string;
  sku: string;
  name: string;
  brand: string;
  unit: string;
  stock: StockStatus;
  category: CategoryId;
  keySpec: string;
  description: string;
  createdAt: string;
  createdBy: string | null;
};

export type CustomProductInput = {
  name: string;
  brand?: string;
  unit?: string;
  stock?: StockStatus;
  category?: CategoryId;
  keySpec?: string;
  description?: string;
};

declare global {
  var __eelsCustomProductsReady: boolean | undefined;
}

type Sql = NonNullable<Awaited<ReturnType<typeof getSql>>>;

async function ensureTable(sql: Sql) {
  if (globalThis.__eelsCustomProductsReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS custom_products (
      slug text PRIMARY KEY,
      sku text UNIQUE NOT NULL,
      name text NOT NULL,
      brand text NOT NULL DEFAULT 'EELS',
      unit text NOT NULL DEFAULT 'piece',
      stock text NOT NULL DEFAULT 'in',
      category text NOT NULL DEFAULT 'accessories',
      key_spec text NOT NULL DEFAULT '',
      description text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now(),
      created_by text
    )
  `;
  globalThis.__eelsCustomProductsReady = true;
}

const DATA_DIR = path.join(process.cwd(), ".data");
const FILE = path.join(DATA_DIR, "custom-products.json");

const VALID_STOCK: StockStatus[] = ["in", "low", "request", "out"];
const CATEGORY_IDS = new Set<string>(categories.map((c) => c.id));

function cleanStock(v: unknown): StockStatus {
  return typeof v === "string" && (VALID_STOCK as string[]).includes(v) ? (v as StockStatus) : "in";
}

function cleanCategory(v: unknown): CategoryId {
  return typeof v === "string" && CATEGORY_IDS.has(v) ? (v as CategoryId) : "accessories";
}

/** Default illustration used when a custom item has no photo yet. */
export function artForCategory(category: CategoryId): ProductArt {
  switch (category) {
    case "breakers":
      return "mcb";
    case "cables":
      return "cable";
    case "switches":
      return "socket";
    case "conduits":
      return "conduit";
    case "lighting":
      return "panel";
    case "solar":
      return "solar";
    case "tools":
      return "toolbox";
    default:
      return "controller";
  }
}

export function customProductToProduct(record: CustomProductRecord, imageUrl?: string | null): Product {
  return {
    slug: record.slug,
    name: record.name,
    brand: record.brand,
    price: null,
    unit: record.unit,
    stock: record.stock,
    sku: record.sku,
    category: record.category,
    collections: ["new-arrivals"],
    keySpec: record.keySpec || record.name,
    specs: record.keySpec ? [{ label: "Details", value: record.keySpec }] : [],
    description: record.description || record.name,
    warranty: "Warranty confirmed on order",
    art: artForCategory(record.category),
    image: imageUrl ?? undefined,
  };
}

function rowFromSql(r: Record<string, unknown>): CustomProductRecord {
  return {
    slug: String(r.slug),
    sku: String(r.sku),
    name: String(r.name),
    brand: String(r.brand || "EELS"),
    unit: String(r.unit || "piece"),
    stock: cleanStock(r.stock),
    category: cleanCategory(r.category),
    keySpec: String(r.key_spec ?? ""),
    description: String(r.description ?? ""),
    createdAt: new Date(r.created_at as string | Date).toISOString(),
    createdBy: (r.created_by as string) ?? null,
  };
}

async function readFileStore(): Promise<CustomProductRecord[]> {
  try {
    const raw = JSON.parse(await fs.readFile(FILE, "utf8")) as unknown;
    return Array.isArray(raw) ? (raw as CustomProductRecord[]) : [];
  } catch {
    return [];
  }
}

async function writeFileStore(rows: CustomProductRecord[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(rows, null, 2), "utf8");
}

/** Admin-added goods. Throws when the database fails (used by the shop cache). */
export async function readCustomProducts(): Promise<CustomProductRecord[]> {
  const sql = await getSql();
  if (sql) {
    await ensureTable(sql);
    const rows = await sql`SELECT * FROM custom_products ORDER BY created_at ASC`;
    return rows.map((r) => rowFromSql(r as Record<string, unknown>));
  }
  return await readFileStore();
}

export async function listCustomProducts(): Promise<CustomProductRecord[]> {
  try {
    return await readCustomProducts();
  } catch (err) {
    console.error("[custom-products] list failed", err);
    return await readFileStore().catch(() => []);
  }
}

export async function getCustomProduct(slug: string): Promise<CustomProductRecord | null> {
  if (!slug) return null;
  const all = await listCustomProducts();
  return all.find((row) => row.slug === slug) ?? null;
}

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function newSku(existing: Set<string>): string {
  for (let i = 0; i < 20; i++) {
    const sku = `EELS-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    if (!existing.has(sku)) return sku;
  }
  return `EELS-${Date.now().toString(36).toUpperCase()}`;
}

export async function createCustomProduct(
  input: CustomProductInput,
  by: string | null,
): Promise<CustomProductRecord> {
  const existing = await listCustomProducts();
  const takenSlugs = new Set([...products.map((p) => p.slug), ...existing.map((r) => r.slug)]);
  const takenSkus = new Set([...products.map((p) => p.sku), ...existing.map((r) => r.sku)]);
  const base = slugify(input.name) || "item";

  let slug = base;
  for (let n = 2; takenSlugs.has(slug); n++) slug = `${base}-${n}`;

  const record: CustomProductRecord = {
    slug,
    sku: newSku(takenSkus),
    name: input.name,
    brand: input.brand?.trim() || "EELS",
    unit: input.unit?.trim() || "piece",
    stock: cleanStock(input.stock),
    category: cleanCategory(input.category),
    keySpec: input.keySpec?.trim() || "",
    description: input.description?.trim() || "",
    createdAt: new Date().toISOString(),
    createdBy: by,
  };

  const sql = await getSql();
  if (sql) {
    await ensureTable(sql);
    await sql`
      INSERT INTO custom_products (slug, sku, name, brand, unit, stock, category, key_spec, description, created_by)
      VALUES (
        ${record.slug}, ${record.sku}, ${record.name}, ${record.brand}, ${record.unit},
        ${record.stock}, ${record.category}, ${record.keySpec}, ${record.description}, ${record.createdBy}
      )
    `;
    return record;
  }

  existing.push(record);
  await writeFileStore(existing);
  return record;
}

export async function updateCustomProduct(
  slug: string,
  patch: Partial<CustomProductInput>,
): Promise<CustomProductRecord | null> {
  const current = await getCustomProduct(slug);
  if (!current) return null;

  const next: CustomProductRecord = {
    ...current,
    ...(patch.name !== undefined ? { name: patch.name } : {}),
    ...(patch.brand !== undefined ? { brand: patch.brand.trim() || "EELS" } : {}),
    ...(patch.unit !== undefined ? { unit: patch.unit.trim() || "piece" } : {}),
    ...(patch.stock !== undefined ? { stock: cleanStock(patch.stock) } : {}),
    ...(patch.category !== undefined ? { category: cleanCategory(patch.category) } : {}),
    ...(patch.keySpec !== undefined ? { keySpec: patch.keySpec.trim() } : {}),
    ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
  };

  const sql = await getSql();
  if (sql) {
    await ensureTable(sql);
    const rows = await sql`
      UPDATE custom_products SET
        name = ${next.name},
        brand = ${next.brand},
        unit = ${next.unit},
        stock = ${next.stock},
        category = ${next.category},
        key_spec = ${next.keySpec},
        description = ${next.description}
      WHERE slug = ${slug}
      RETURNING *
    `;
    return rows[0] ? rowFromSql(rows[0] as Record<string, unknown>) : null;
  }

  const rows = await readFileStore();
  const idx = rows.findIndex((r) => r.slug === slug);
  if (idx === -1) return null;
  rows[idx] = next;
  await writeFileStore(rows);
  return next;
}

export async function deleteCustomProduct(slug: string): Promise<boolean> {
  const sql = await getSql();
  if (sql) {
    await ensureTable(sql);
    const rows = await sql`DELETE FROM custom_products WHERE slug = ${slug} RETURNING slug`;
    return rows.length > 0;
  }
  const rows = await readFileStore();
  const next = rows.filter((r) => r.slug !== slug);
  if (next.length === rows.length) return false;
  await writeFileStore(next);
  return true;
}
