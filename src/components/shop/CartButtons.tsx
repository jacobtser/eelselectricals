"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { CheckIcon, CartIcon } from "@/components/Icons";
import { useCart } from "@/lib/cart";
import type { Product } from "@/lib/products";
import { CART_ADDED_EVENT } from "@/lib/shop/settings";

export function AddToCartButton({
  product,
  qty = 1,
  className,
  compact,
}: {
  product: Product;
  qty?: number;
  className?: string;
  compact?: boolean;
}) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);

  if (product.stock === "out") {
    return (
      <button
        type="button"
        disabled
        className={clsx(
          "inline-flex cursor-not-allowed items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/10 bg-white/5 font-semibold text-mist-400",
          compact ? "h-11 px-4 text-sm" : "px-5 py-3.5",
          className,
        )}
      >
        Out of stock
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        add(product.slug, qty);
        setAdded(true);
        window.dispatchEvent(new CustomEvent(CART_ADDED_EVENT, { detail: { slug: product.slug, qty } }));
        window.setTimeout(() => setAdded(false), 1800);
      }}
      className={clsx(
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-buy font-bold text-on-buy transition-colors hover:bg-buy-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-buy",
        compact ? "h-11 px-4 text-sm" : "px-5 py-3.5",
        className,
      )}
      aria-label={`Add ${product.name} to cart`}
    >
      {added ? (
        <>
          <CheckIcon className="h-4 w-4" /> Added
        </>
      ) : (
        <>
          <CartIcon className="h-4 w-4" />
          {compact ? "Add" : "Add to Cart"}
        </>
      )}
    </button>
  );
}

export function BuyNowButton({
  product,
  qty = 1,
  className,
}: {
  product: Product;
  qty?: number;
  className?: string;
}) {
  const { add } = useCart();
  const router = useRouter();
  if (product.stock === "out") return null;

  return (
    <button
      type="button"
      onClick={() => {
        add(product.slug, qty);
        router.push("/cart");
      }}
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-volt-400 to-volt-600 px-5 py-3.5 font-bold text-on-accent shadow-[0_0_36px_-10px_rgba(59,155,255,0.9)] transition-transform hover:-translate-y-0.5",
        className,
      )}
      aria-label={`Buy ${product.name} now`}
    >
      Buy Now
    </button>
  );
}
