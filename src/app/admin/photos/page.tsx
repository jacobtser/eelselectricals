import type { Metadata } from "next";
import { AdminBar } from "@/components/admin/AdminBar";
import { ProductPhotoManager, type PhotoRow } from "@/components/ProductPhotoManager";
import { requirePermission } from "@/lib/auth";
import { isPersistent, listProductImages } from "@/lib/db";
import { categories, products } from "@/lib/products";
import { customProductToProduct, listCustomProducts } from "@/lib/shop/custom-products";
import { cloudinaryConfig } from "@/lib/uploads";
import { imageGenerationConfigured } from "@/lib/product-image-ai";

export const metadata: Metadata = {
  title: "Product photos",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminPhotosPage() {
  const session = await requirePermission("products", "edit");
  const [images, persistent, custom] = await Promise.all([
    listProductImages(),
    isPersistent(),
    listCustomProducts(),
  ]);
  const bySlug = new Map(images.map((img) => [img.slug, img]));
  const aiEnabled = imageGenerationConfigured();

  const rows: PhotoRow[] = [
    ...products.map((p) => {
      const img = bySlug.get(p.slug);
      return {
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        category: p.category,
        art: p.art,
        url: img?.url ?? p.image ?? null,
        source: img?.source ?? null,
      };
    }),
    ...custom.map((record) => {
      const p = customProductToProduct(record);
      const img = bySlug.get(record.slug);
      return {
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        category: p.category,
        art: p.art,
        url: img?.url ?? null,
        source: img?.source ?? null,
      };
    }),
  ];

  const warnings: string[] = [];
  if (!persistent) {
    warnings.push(
      "DATABASE_URL is not set, so changes are saved to local files. On Vercel they would be lost on the next deploy.",
    );
  }
  if (!cloudinaryConfig() && !persistent && process.env.VERCEL) {
    warnings.push(
      "Cloudinary and DATABASE_URL are both missing, so uploaded files would not be stored on Vercel.",
    );
  }
  if (!aiEnabled) {
    warnings.push("GEMINI_API_KEY is not set, so AI photo generation is turned off. Uploads still work.");
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <AdminBar session={session} current="/admin/photos" />

      <div className="mt-8">
        <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">Product photos</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-mist-400">
          Upload a real photo of each product, or press <strong className="text-mist-200">Generate (AI)</strong>{" "}
          to have Gemini create a photorealistic studio shot from the product&apos;s name and specs.
          Check every AI photo against the real item before relying on it, and replace it with a
          real photo where the exact look matters. Changes appear in the shop within a minute.
        </p>
      </div>

      <ProductPhotoManager
        rows={rows}
        categories={categories.map((c) => ({ id: c.id, label: c.label }))}
        aiEnabled={aiEnabled}
        warnings={warnings}
      />
    </div>
  );
}
