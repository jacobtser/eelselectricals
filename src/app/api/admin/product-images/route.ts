import { NextResponse } from "next/server";
import { sessionWith } from "@/lib/auth";
import { isSameOrigin } from "@/lib/security";
import { deleteProductImage, setProductImage } from "@/lib/db";
import { getProduct, type Product } from "@/lib/products";
import { customProductToProduct, getCustomProduct } from "@/lib/shop/custom-products";
import { invalidateCatalog } from "@/lib/shop/inventory";
import { normalizeImageUrl } from "@/lib/image-url";
import { revalidateShop } from "@/lib/shop/revalidate";
import { savePhoto } from "@/lib/uploads";
import { generateProductImage } from "@/lib/product-image-ai";

export const runtime = "nodejs";
// AI image generation can take up to a minute.
export const maxDuration = 120;

async function guard(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, message: "Forbidden" }, { status: 403 });
  }
  const session = await sessionWith("products", "edit");
  if (!session) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }
  return null;
}

function bad(message: string, status = 422) {
  return NextResponse.json({ ok: false, message }, { status });
}

async function resolveProduct(slug: string): Promise<Product | undefined> {
  const builtIn = getProduct(slug);
  if (builtIn) return builtIn;
  const custom = await getCustomProduct(slug);
  return custom ? customProductToProduct(custom) : undefined;
}

/**
 * Attach a photo to a product.
 *  - multipart/form-data with `slug` + `file`  → owner upload
 *  - multipart/form-data with `slug` + `url`   → pasted image link
 *  - JSON `{ slug, url }`                      → pasted image link
 *  - JSON `{ slug, generate: true, extra? }`   → photorealistic AI shot
 */
export async function POST(req: Request) {
  const denied = await guard(req);
  if (denied) return denied;

  const type = req.headers.get("content-type") ?? "";

  if (type.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    const slug = String(form?.get("slug") ?? "");
    const file = form?.get("file");
    const rawUrl = form?.get("url");
    if (!(await resolveProduct(slug))) return bad("Product not found.", 404);

    let url: string;
    let source: "upload" | "link";
    if (file instanceof File && file.size > 0) {
      const saved = await savePhoto(file);
      if (!saved.ok) return bad(saved.message);
      url = saved.url;
      source = "upload";
    } else {
      const link = normalizeImageUrl(rawUrl);
      if (!link.ok) return bad(link.message);
      url = link.url;
      source = "link";
    }

    const record = await setProductImage(slug, url, source);
    invalidateCatalog();
    revalidateShop(slug);
    return NextResponse.json({ ok: true, image: record });
  }

  const body = (await req.json().catch(() => null)) as
    | { slug?: unknown; generate?: unknown; extra?: unknown; url?: unknown }
    | null;
  const slug = typeof body?.slug === "string" ? body.slug : "";
  const product = await resolveProduct(slug);
  if (!product) return bad("Product not found.", 404);

  if (typeof body?.url === "string" && body.url.trim()) {
    const link = normalizeImageUrl(body.url);
    if (!link.ok) return bad(link.message);
    const record = await setProductImage(slug, link.url, "link");
    invalidateCatalog();
    revalidateShop(slug);
    return NextResponse.json({ ok: true, image: record });
  }

  if (body?.generate !== true) return bad("Nothing to do.");
  const extra = typeof body.extra === "string" ? body.extra.trim().slice(0, 300) : undefined;

  const result = await generateProductImage(product, extra);
  if (!result.ok) return bad(result.message, 502);

  const ext = result.image.mimeType.includes("jpeg") ? "jpg" : result.image.mimeType.split("/")[1] || "png";
  const file = new File([new Uint8Array(result.image.bytes)], `${slug}.${ext}`, {
    type: result.image.mimeType,
  });
  const saved = await savePhoto(file);
  if (!saved.ok) return bad(saved.message, 500);
  const record = await setProductImage(slug, saved.url, "ai");
  invalidateCatalog();
  revalidateShop(slug);
  return NextResponse.json({ ok: true, image: record, model: result.image.model });
}

/** Remove a product's photo so the shop falls back to the illustration. */
export async function DELETE(req: Request) {
  const denied = await guard(req);
  if (denied) return denied;
  const slug = new URL(req.url).searchParams.get("slug") ?? "";
  if (!(await resolveProduct(slug))) return bad("Product not found.", 404);
  const done = await deleteProductImage(slug);
  invalidateCatalog();
  revalidateShop(slug);
  return NextResponse.json({ ok: done });
}
