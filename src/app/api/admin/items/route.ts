import { NextResponse } from "next/server";
import { audit, sessionWith } from "@/lib/auth";
import { isSameOrigin } from "@/lib/security";
import { deleteProductImage, listProductImages, setProductImage } from "@/lib/db";
import { categories, type CategoryId, type StockStatus } from "@/lib/products";
import {
  createCustomProduct,
  customProductToProduct,
  deleteCustomProduct,
  getCustomProduct,
  updateCustomProduct,
  type CustomProductRecord,
} from "@/lib/shop/custom-products";
import {
  deleteInventory,
  invalidateCatalog,
  listInventory,
  saveInventory,
} from "@/lib/shop/inventory";
import { normalizeImageUrl } from "@/lib/image-url";
import { savePhoto } from "@/lib/uploads";
import { revalidateShop } from "@/lib/shop/revalidate";
import type { CustomProductInput } from "@/lib/shop/custom-products";

export const runtime = "nodejs";
export const maxDuration = 60;

const CATEGORY_IDS = new Set<string>(categories.map((c) => c.id));
const STOCK_VALUES: StockStatus[] = ["in", "low", "request", "out"];

async function guard(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, message: "Forbidden." }, { status: 403 });
  }
  const session = await sessionWith("products", "edit");
  if (!session) {
    return NextResponse.json({ ok: false, message: "Unauthorized." }, { status: 401 });
  }
  return session;
}

function bad(message: string, status = 422) {
  return NextResponse.json({ ok: false, message }, { status });
}

function text(value: unknown, max = 200): string | undefined {
  if (value === undefined || value === null) return undefined;
  return String(value).trim().slice(0, max);
}

function bool(value: unknown): boolean | undefined {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    if (["true", "1", "yes", "on"].includes(v)) return true;
    if (["false", "0", "no", "off"].includes(v)) return false;
  }
  return undefined;
}

function parsePrice(value: unknown): { ok: true; value: number | null } | { ok: false } {
  if (value === undefined || value === null || value === "") return { ok: true, value: null };
  const n = typeof value === "number" ? value : Number(String(value).replace(/[, ]/g, ""));
  if (!Number.isFinite(n) || n <= 0 || n >= 10_000_000) return { ok: false };
  return { ok: true, value: Math.round(n * 100) / 100 };
}

function parseName(value: unknown): string | null {
  const name = text(value, 120);
  if (!name || name.length < 2) return null;
  return name;
}

function parseCategory(value: unknown): CategoryId | undefined | null {
  if (value === undefined || value === null || value === "") return undefined;
  const v = String(value);
  return CATEGORY_IDS.has(v) ? (v as CategoryId) : null;
}

function parseStock(value: unknown): StockStatus | undefined | null {
  if (value === undefined || value === null || value === "") return undefined;
  const v = String(value);
  return (STOCK_VALUES as string[]).includes(v) ? (v as StockStatus) : null;
}

function adminItem(
  record: CustomProductRecord,
  price: number | null,
  published: boolean,
  imageUrl: string | null,
) {
  return {
    slug: record.slug,
    sku: record.sku,
    name: record.name,
    brand: record.brand,
    category: record.category,
    unit: record.unit,
    stock: record.stock,
    keySpec: record.keySpec,
    description: record.description,
    price,
    published,
    imageUrl,
    art: customProductToProduct(record).art,
    createdAt: record.createdAt,
  };
}

/**
 * Add a new shop item (custom product). Accepts multipart/form-data with an
 * optional `file` photo, or JSON. Price is stored in the inventory table so it
 * can also be edited later under Stock and prices.
 */
export async function POST(req: Request) {
  const session = await guard(req);
  if (session instanceof NextResponse) return session;

  const type = req.headers.get("content-type") ?? "";
  let body: Record<string, unknown> = {};
  let file: File | null = null;

  if (type.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    if (!form) return bad("Invalid form.");
    body = Object.fromEntries([...form.entries()].filter(([key]) => key !== "file"));
    const raw = form.get("file");
    if (raw instanceof File && raw.size > 0) file = raw;
  } else {
    const json = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!json || typeof json !== "object") return bad("Invalid request.");
    body = json;
  }

  const name = parseName(body.name);
  if (!name) return bad("Enter an item name (at least 2 characters).");
  const category = parseCategory(body.category);
  if (category === null) return bad("Choose a valid category.");
  const stock = parseStock(body.stock);
  if (stock === null) return bad("Choose a valid stock status.");
  const price = parsePrice(body.price);
  if (!price.ok) return bad("Enter a price greater than 0, or leave it blank for price on request.");
  const published = bool(body.published) ?? true;

  const input: CustomProductInput = {
    name,
    brand: text(body.brand, 80) || "EELS",
    unit: text(body.unit, 40) || "piece",
    stock: stock ?? "in",
    category: category ?? "accessories",
    keySpec: text(body.keySpec, 200) ?? "",
    description: text(body.description, 2000) ?? "",
  };

  const record = await createCustomProduct(input, session.name);
  await saveInventory(record.sku, { price: price.value, published }, session.name, "Added new item");

  let imageUrl: string | null = null;
  let warning: string | undefined;
  if (file) {
    const saved = await savePhoto(file);
    if (!saved.ok) {
      warning = `Item was added, but the photo failed: ${saved.message}`;
    } else {
      await setProductImage(record.slug, saved.url, "upload");
      imageUrl = saved.url;
    }
  } else if (typeof body.imageUrl === "string" && body.imageUrl.trim()) {
    const link = normalizeImageUrl(body.imageUrl);
    if (!link.ok) {
      warning = `Item was added, but the picture link failed: ${link.message}`;
    } else {
      await setProductImage(record.slug, link.url, "link");
      imageUrl = link.url;
    }
  }

  invalidateCatalog();
  revalidateShop(record.slug);
  await audit({ id: session.id, name: session.name }, "Added new shop item", `${record.name} (${record.sku})`);
  return NextResponse.json({
    ok: true,
    item: adminItem(record, price.value, published, imageUrl),
    warning,
  });
}

/** Edit a custom item's details, price, or shop visibility. */
export async function PATCH(req: Request) {
  const session = await guard(req);
  if (session instanceof NextResponse) return session;

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return bad("Invalid request.");
  const slug = typeof body.slug === "string" ? body.slug.trim() : "";
  const current = await getCustomProduct(slug);
  if (!current) return bad("Item not found.", 404);

  const patch: Partial<CustomProductInput> = {};
  if ("name" in body) {
    const name = parseName(body.name);
    if (!name) return bad("Enter an item name (at least 2 characters).");
    patch.name = name;
  }
  if ("brand" in body) patch.brand = text(body.brand, 80) || "EELS";
  if ("unit" in body) patch.unit = text(body.unit, 40) || "piece";
  if ("category" in body) {
    const category = parseCategory(body.category);
    if (!category) return bad("Choose a valid category.");
    patch.category = category;
  }
  if ("stock" in body) {
    const stock = parseStock(body.stock);
    if (!stock) return bad("Choose a valid stock status.");
    patch.stock = stock;
  }
  if ("keySpec" in body) patch.keySpec = text(body.keySpec, 200) ?? "";
  if ("description" in body) patch.description = text(body.description, 2000) ?? "";

  let price: number | null | undefined;
  if ("price" in body) {
    const parsed = parsePrice(body.price);
    if (!parsed.ok) return bad("Enter a price greater than 0, or leave it blank for price on request.");
    price = parsed.value;
  }
  const published = "published" in body ? bool(body.published) : undefined;

  const record = await updateCustomProduct(slug, patch);
  if (!record) return bad("Item not found.", 404);

  if (price !== undefined || published !== undefined) {
    await saveInventory(
      record.sku,
      {
        ...(price !== undefined ? { price } : {}),
        ...(published !== undefined ? { published } : {}),
      },
      session.name,
      "Edited custom item",
    );
  }

  invalidateCatalog();
  revalidateShop(record.slug);
  const [inv, images] = await Promise.all([listInventory(), listProductImages()]);
  const row = inv.get(record.sku);
  const imageUrl = images.find((img) => img.slug === record.slug)?.url ?? null;
  await audit({ id: session.id, name: session.name }, "Edited shop item", `${record.name} (${record.sku})`);
  return NextResponse.json({
    ok: true,
    item: adminItem(record, row?.price ?? null, row?.published ?? true, imageUrl),
  });
}

/** Delete a custom item and its photo / inventory row. */
export async function DELETE(req: Request) {
  const session = await guard(req);
  if (session instanceof NextResponse) return session;

  const slug = new URL(req.url).searchParams.get("slug") ?? "";
  const current = await getCustomProduct(slug);
  if (!current) return bad("Item not found.", 404);

  await deleteCustomProduct(slug);
  await deleteProductImage(slug);
  await deleteInventory(current.sku);
  invalidateCatalog();
  revalidateShop(slug);
  await audit({ id: session.id, name: session.name }, "Deleted shop item", `${current.name} (${current.sku})`);
  return NextResponse.json({ ok: true });
}
