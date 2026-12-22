"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { getProduct as getCatalogProduct, type Product, type StockStatus } from "./products";

/* -------------------------------------------------------------------------- */
/* Live price and stock from the Stock and prices screen (Shop Link). The     */
/* cart shows them as soon as they load; checkout always re-checks them on    */
/* the server.                                                                 */
/* -------------------------------------------------------------------------- */

type LiveInfo = {
  published: boolean;
  price: number | null;
  stock: StockStatus;
  stockLeft: number | null;
  /** Admin-added goods arrive with their full product details. */
  product?: Product;
};
const liveListeners = new Set<() => void>();
let liveMap: Map<string, LiveInfo> = new Map();

function subscribeLive(listener: () => void) {
  liveListeners.add(listener);
  return () => liveListeners.delete(listener);
}

async function refreshLive(slugs: string[]) {
  if (slugs.length === 0) return;
  try {
    const res = await fetch(`/api/shop/live?slugs=${encodeURIComponent(slugs.join(","))}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { items: (LiveInfo & { slug: string })[] };
    const next = new Map(liveMap);
    for (const it of data.items) next.set(it.slug, it);
    liveMap = next;
    for (const l of liveListeners) l();
  } catch {
    /* offline: keep catalogue values */
  }
}

function withLive(slug: string, live: Map<string, LiveInfo>): Product | undefined {
  const info = live.get(slug);
  const p = getCatalogProduct(slug) ?? info?.product;
  if (!p) return p;
  if (!info) return p;
  return {
    ...p,
    price: info.price,
    stock: info.published ? info.stock : "out",
    stockLeft: info.stockLeft ?? undefined,
  };
}


export type CartItem = { slug: string; qty: number };

type CartValue = {
  items: CartItem[];
  ready: boolean;
  count: number;
  /** GHS total; excludes quote-only items */
  subtotal: number;
  add: (slug: string, qty?: number) => void;
  setQty: (slug: string, qty: number) => void;
  remove: (slug: string) => void;
  clear: () => void;
};

const STORAGE_KEY = "pf-cart-v1";
const EMPTY_CART: CartItem[] = [];
const CartContext = createContext<CartValue | null>(null);

/* -------------------------------------------------------------------------- */
/* Tiny external store backed by localStorage.                                 */
/* Using useSyncExternalStore keeps the server render (empty cart) and the     */
/* hydrated client render in sync without setState-inside-effect cascades.     */
/* -------------------------------------------------------------------------- */

const listeners = new Set<() => void>();
let cachedCart: CartItem[] | null = null;

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,119}$/i;

function normalizeItems(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return EMPTY_CART;
  return value
    .filter(
      (it): it is CartItem =>
        !!it &&
        typeof it === "object" &&
        typeof (it as CartItem).slug === "string" &&
        SLUG_PATTERN.test((it as CartItem).slug) &&
        typeof (it as CartItem).qty === "number" &&
        (it as CartItem).qty > 0,
    )
    .map((it) => ({ slug: it.slug, qty: Math.min(Math.floor(it.qty), 999) }));
}

function readStore(): CartItem[] {
  if (typeof window === "undefined") return EMPTY_CART;
  if (cachedCart) return cachedCart;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    cachedCart = raw ? normalizeItems(JSON.parse(raw)) : EMPTY_CART;
  } catch {
    cachedCart = EMPTY_CART;
  }
  return cachedCart;
}

function emitChange() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (typeof window === "undefined") return () => listeners.delete(listener);

  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    try {
      cachedCart = event.newValue ? normalizeItems(JSON.parse(event.newValue)) : EMPTY_CART;
    } catch {
      cachedCart = EMPTY_CART;
    }
    listener();
  };

  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function writeStore(items: CartItem[]) {
  cachedCart = items;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* storage full or blocked — cart still works in memory */
  }
  emitChange();
}

/** False during SSR + the first hydration pass, true once the browser owns it. */
function subscribeReady(listener: () => void) {
  return subscribe(listener);
}

export function CartProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(subscribe, readStore, () => EMPTY_CART);
  const ready = useSyncExternalStore(
    subscribeReady,
    () => true,
    () => false,
  );
  const live = useSyncExternalStore(subscribeLive, () => liveMap, () => liveMap);
  const slugKey = items.map((it) => it.slug).sort().join(",");
  useEffect(() => {
    void refreshLive(slugKey ? slugKey.split(",") : []);
  }, [slugKey]);

  const add = useCallback((slug: string, qty = 1) => {
    if (!SLUG_PATTERN.test(slug)) return;
    const amount = Math.min(Math.max(1, Math.floor(qty)), 999);
    const prev = readStore();
    const found = prev.find((it) => it.slug === slug);
    if (found) {
      writeStore(
        prev.map((it) =>
          it.slug === slug ? { ...it, qty: Math.min(it.qty + amount, 999) } : it,
        ),
      );
      return;
    }
    writeStore([...prev, { slug, qty: amount }]);
  }, []);

  const setQty = useCallback((slug: string, qty: number) => {
    const prev = readStore();
    if (qty <= 0) {
      writeStore(prev.filter((it) => it.slug !== slug));
      return;
    }
    const amount = Math.min(Math.max(1, Math.floor(qty)), 999);
    writeStore(prev.map((it) => (it.slug === slug ? { ...it, qty: amount } : it)));
  }, []);

  const remove = useCallback((slug: string) => {
    writeStore(readStore().filter((it) => it.slug !== slug));
  }, []);

  const clear = useCallback(() => {
    writeStore([]);
  }, []);

  const value = useMemo<CartValue>(() => {
    const resolved = items.flatMap((it) => {
      const product = withLive(it.slug, live);
      return product ? [{ ...it, product }] : [];
    });
    const count = resolved.reduce((n, it) => n + it.qty, 0);
    const subtotal = resolved.reduce(
      (sum, it) =>
        sum + (it.product.price && it.product.price > 0 && it.product.stock !== "out" ? it.product.price : 0) * it.qty,
      0,
    );
    return { items, ready, count, subtotal, add, setQty, remove, clear };
  }, [items, ready, live, add, setQty, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}

/** Resolved cart lines (item + product), quote-only items included. */
export function useCartLines(): { item: CartItem; product: Product }[] {
  const { items } = useCart();
  const live = useSyncExternalStore(subscribeLive, () => liveMap, () => liveMap);
  return items.flatMap((it) => {
    const product = withLive(it.slug, live);
    return product ? [{ item: it, product }] : [];
  });
}
