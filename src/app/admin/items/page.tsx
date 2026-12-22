import type { Metadata } from "next";
import { AdminBar } from "@/components/admin/AdminBar";
import { ItemsManager, type ItemRow } from "@/components/admin/ItemsManager";
import { requirePermission } from "@/lib/auth";
import { isPersistent, listProductImages } from "@/lib/db";
import { categories } from "@/lib/products";
import { customProductToProduct, listCustomProducts } from "@/lib/shop/custom-products";
import { listInventory } from "@/lib/shop/inventory";

export const metadata: Metadata = {
  title: "Add items",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminItemsPage() {
  const session = await requirePermission("products", "edit");
  const [custom, inventory, images, persistent] = await Promise.all([
    listCustomProducts(),
    listInventory(),
    listProductImages(),
    isPersistent(),
  ]);
  const imageBySlug = new Map(images.map((img) => [img.slug, img.url]));

  const rows: ItemRow[] = custom.map((record) => {
    const p = customProductToProduct(record);
    const inv = inventory.get(record.sku);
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
      price: inv?.price ?? null,
      published: inv?.published ?? true,
      imageUrl: imageBySlug.get(record.slug) ?? null,
      art: p.art,
    };
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <AdminBar session={session} current="/admin/items" />

      <div className="mt-8">
        <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">Add items</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-mist-400">
          Add new goods to the shop with their own pictures and prices, then change them whenever you need. Existing
          catalogue items can be edited under{" "}
          <a href="/admin/stock" className="font-semibold text-accent-300 hover:underline">
            Stock and prices
          </a>{" "}
          and{" "}
          <a href="/admin/photos" className="font-semibold text-accent-300 hover:underline">
            Product photos
          </a>
          . For the business logo and link preview picture, open{" "}
          <a href="/admin/site-images" className="font-semibold text-accent-300 hover:underline">
            Site pictures
          </a>
          .
        </p>
      </div>

      <ItemsManager
        initialRows={rows}
        categories={categories.map((c) => ({ id: c.id, label: c.label }))}
        persistent={persistent}
      />
    </div>
  );
}
