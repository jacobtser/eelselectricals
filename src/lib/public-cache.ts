import { revalidateTag, unstable_cache } from "next/cache";

/**
 * Shared cache for what the public pages read from the database.
 *
 * The free Neon database pauses itself after 5 minutes with no queries and
 * only counts the time it is awake. Before this cache, every page view and
 * every page refresh queried it (logo, product photos, stock, reviews), so it
 * never paused and used up its monthly compute allowance: then every sign-in
 * and admin page failed until the allowance came back.
 *
 * Public reads now come from one shared cache that refreshes at most once an
 * hour. Staff changes clear the matching tag straight away, so edits still
 * show at once. Admin screens and payments keep reading the database directly.
 */

export const PUBLIC_CACHE_SECONDS = 60 * 60;

export const CacheTags = {
  shop: "shop-data",
  siteImages: "site-images",
  proof: "service-proof",
  knowledge: "knowledge",
} as const;

export type CacheTag = (typeof CacheTags)[keyof typeof CacheTags];

/**
 * Wrap a database read in the shared cache. The function must throw when the
 * database fails, so a failure is never stored as an empty result.
 */
export function cachedRead<A extends unknown[], T>(
  key: string,
  tag: CacheTag,
  fn: (...args: A) => Promise<T>,
): (...args: A) => Promise<T> {
  return unstable_cache(fn, ["eels-public", key], {
    revalidate: PUBLIC_CACHE_SECONDS,
    tags: [tag],
  });
}

/** Clear cached public data after staff change it. Safe outside a request. */
export function expireCache(...tags: CacheTag[]) {
  for (const tag of tags) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch (err) {
      // Outside a request (scripts, tests) there is no cache to clear.
      if (process.env.NODE_ENV !== "test") console.warn("[public-cache] could not clear", tag, err);
    }
  }
}
