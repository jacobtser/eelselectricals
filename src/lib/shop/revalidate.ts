import { revalidatePath } from "next/cache";
import { CacheTags, expireCache } from "@/lib/public-cache";

/**
 * Clear cached shop pages after an admin changes a product, price, photo or
 * stock setting. The product detail page is cached (ISR), so purge it along
 * with the shop front and home page listings.
 */
export function revalidateShop(slug?: string | null) {
  expireCache(CacheTags.shop);
  if (slug) revalidatePath(`/shop/${slug}`);
  revalidatePath("/shop");
  revalidatePath("/");
}
