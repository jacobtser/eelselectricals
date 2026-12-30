import type { Product } from "@/lib/products";

/*
 * Product search data (schema.org JSON-LD) for a shop page.
 *
 * Google only accepts Product markup on a page when the offer has a real
 * price above zero and the product has a picture. A page that fails those
 * checks is reported as an error in Search Console, so this returns null
 * instead of half-filled markup. Nothing here is invented: the price, photo
 * and stock all come from the product as the page shows it.
 */

export type ProductSearchInput = {
  name: string;
  description: string;
  brand?: string;
  /** absolute URL of the product page */
  url: string;
  /** site root, used to make a relative photo address absolute */
  siteUrl: string;
};

type StockForSearch = Pick<Product, "sku" | "price" | "stock" | "image">;

/** Google's allowed values (merchant listings and product snippets). */
const AVAILABILITY: Record<Product["stock"], string> = {
  in: "https://schema.org/InStock",
  low: "https://schema.org/InStock",
  // Priced but stock confirmed by the team after the order: closest match.
  request: "https://schema.org/BackOrder",
  out: "https://schema.org/OutOfStock",
};

/** Absolute https address for a product photo, or null if it can't be used. */
export function absolutePhotoUrl(image: string | undefined, siteUrl: string): string | null {
  if (!image) return null;
  const trimmed = image.trim();
  if (!trimmed || trimmed.startsWith("data:")) return null;
  try {
    const url = new URL(trimmed, `${siteUrl.replace(/\/$/, "")}/`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function productJsonLd(
  product: StockForSearch,
  input: ProductSearchInput,
): Record<string, unknown> | null {
  const price = product.price;
  if (price === null || !Number.isFinite(price) || price <= 0) return null;
  const image = absolutePhotoUrl(product.image, input.siteUrl);
  if (!image) return null;
  const availability = AVAILABILITY[product.stock];
  if (!availability) return null;

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    sku: product.sku,
    image: [image],
    ...(input.brand ? { brand: { "@type": "Brand", name: input.brand } } : {}),
    description: input.description,
    offers: {
      "@type": "Offer",
      url: input.url,
      priceCurrency: "GHS",
      price: Number(price.toFixed(2)),
      availability,
    },
  };
}
