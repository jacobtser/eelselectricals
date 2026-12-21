"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCart, useCartLines } from "@/lib/cart";
import { cleanText, formatGHS, isPriced } from "@/lib/products";
import { CART_ADDED_EVENT } from "@/lib/shop/settings";
import { ArrowRightIcon, CheckIcon, CloseIcon, TrashIcon } from "@/components/Icons";
import { ProductImage } from "./ProductImages";
import { FreeDeliveryProgress } from "./FreeDeliveryProgress";

/**
 * Slide-in cart that opens after "Add to cart", so shoppers see what they added
 * without leaving the page. The full cart page is still where they edit and pay.
 */
export function MiniCart() {
  const pathname = usePathname() ?? "/";
  const { subtotal, count, remove } = useCart();
  const lines = useCartLines();
  const [open, setOpen] = useState(false);
  const [lastSlug, setLastSlug] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onAdded = (e: Event) => {
      const detail = (e as CustomEvent<{ slug: string }>).detail;
      returnFocus.current = document.activeElement as HTMLElement | null;
      setLastSlug(detail?.slug ?? null);
      setOpen(true);
    };
    window.addEventListener(CART_ADDED_EVENT, onAdded);
    return () => window.removeEventListener(CART_ADDED_EVENT, onAdded);
  }, []);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open && returnFocus.current) {
      returnFocus.current.focus?.();
      returnFocus.current = null;
    }
  }, [open]);

  // The cart page already shows everything.
  if (pathname.startsWith("/cart") || pathname.startsWith("/admin")) return null;

  const quoteOnly = lines.filter((l) => !isPriced(l.product)).length;

  return (
    <div
      className={open ? "fixed inset-0 z-[70]" : "pointer-events-none fixed inset-0 z-[70]"}
      inert={!open}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close cart"
        onClick={() => setOpen(false)}
        className={`absolute inset-0 bg-black/50 transition-opacity ${open ? "opacity-100" : "opacity-0"}`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Your cart"
        className={`absolute right-0 top-0 flex h-full w-full max-w-sm flex-col border-l border-white/10 bg-ink-900 shadow-2xl transition-transform duration-200 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <p className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <CheckIcon className="h-5 w-5 text-instock" /> Added to your cart
          </p>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setOpen(false)}
            className="grid h-11 w-11 place-items-center rounded-lg text-mist-300 hover:bg-white/5"
            aria-label="Close cart"
            tabIndex={open ? 0 : -1}
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <ul className="flex-1 divide-y divide-white/5 overflow-y-auto px-5">
          {lines.map(({ item, product }) => (
            <li
              key={item.slug}
              className={`flex gap-3 py-4 ${item.slug === lastSlug ? "" : "opacity-90"}`}
            >
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-ink-950">
                <ProductImage product={product} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-semibold text-white">{cleanText(product.name)}</p>
                <p className="mt-1 text-xs text-mist-400">
                  {item.qty} ×{" "}
                  {isPriced(product) ? formatGHS(product.price) : "price on request"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => remove(item.slug)}
                aria-label={`Remove ${cleanText(product.name)} from cart`}
                tabIndex={open ? 0 : -1}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-mist-400 hover:bg-white/5 hover:text-red-300"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            </li>
          ))}
          {lines.length === 0 && <li className="py-10 text-center text-sm text-mist-400">Your cart is empty.</li>}
        </ul>

        <div className="border-t border-white/10 px-5 py-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-mist-300">
              Subtotal ({count} {count === 1 ? "item" : "items"})
            </span>
            <span className="font-display text-xl font-extrabold text-white">{formatGHS(subtotal)}</span>
          </div>
          {quoteOnly > 0 && (
            <p className="mt-1 text-xs text-mist-400">
              {quoteOnly} on-request {quoteOnly === 1 ? "item is" : "items are"} priced separately.
            </p>
          )}
          <FreeDeliveryProgress subtotal={subtotal} className="mt-3" />
          <Link
            href="/cart"
            onClick={() => setOpen(false)}
            tabIndex={open ? 0 : -1}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-buy font-bold text-on-buy hover:bg-buy-hover"
          >
            View cart and check out <ArrowRightIcon className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => setOpen(false)}
            tabIndex={open ? 0 : -1}
            className="mt-2 h-11 w-full rounded-xl text-sm font-semibold text-accent-300 hover:bg-white/5"
          >
            Keep shopping
          </button>
        </div>
      </aside>
    </div>
  );
}
