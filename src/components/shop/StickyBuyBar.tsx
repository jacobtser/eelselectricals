"use client";

import { useEffect, useState } from "react";
import { AddToCartButton } from "./CartButtons";
import { cleanText, formatGHS, isPriced, productOrderMessage, type Product } from "@/lib/products";
import { site, waLink } from "@/lib/site";
import { WhatsAppIcon } from "@/components/Icons";

/**
 * Phones only: once the main buy box scrolls away, a bar with the price,
 * WhatsApp and Add to cart stays just above the bottom tab bar (blueprint step 7).
 */
export function StickyBuyBar({ product }: { product: Product }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 700);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const wa = product.category === "solar" ? site.solarEv.whatsapp : site.whatsapp;
  return (
    <div
      inert={!show}
      className={`fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-white/10 bg-ink-900/95 px-4 py-2.5 backdrop-blur-xl transition-transform sm:hidden ${
        show ? "translate-y-0" : "pointer-events-none translate-y-[200%]"
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-mist-400">{cleanText(product.name)}</p>
          <p className="font-display text-base font-extrabold text-white">
            {isPriced(product) ? formatGHS(product.price) : "Price on request"}
          </p>
        </div>
        <a
          href={waLink(productOrderMessage(product, 1), wa)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Order on WhatsApp"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#25D366]/10 text-wa-accent ring-1 ring-[#25D366]/30"
        >
          <WhatsAppIcon className="h-5 w-5" />
        </a>
        <AddToCartButton product={product} compact className="shrink-0" />
      </div>
    </div>
  );
}
