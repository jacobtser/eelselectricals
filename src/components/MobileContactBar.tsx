"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { site, waLink } from "@/lib/site";
import { ClipboardIcon, PhoneIcon, WhatsAppIcon } from "./Icons";
import { ShopTabBar, isShopPath } from "./shop/ShopTabBar";

/**
 * Sticky bar on phones with the three actions people use most: Call,
 * WhatsApp and Get a quote. Hidden on tablets and laptops, and on staff pages.
 */
export function MobileContactBar() {
  const pathname = usePathname() ?? "/";
  if (pathname.startsWith("/admin")) return null;
  // Shop pages have their own bottom bar (Home, Shop, Search, Cart, Help).
  if (isShopPath(pathname)) return <ShopTabBar />;

  return (
    <>
      {/* Keeps the last part of every page clear of the bar. */}
      <div aria-hidden className="h-16 sm:hidden" />
      <nav
        aria-label="Quick contact"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-white/10 bg-ink-900/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden"
      >
        <a
          href={`tel:${site.phones[0].tel}`}
          className="flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold text-white"
        >
          <PhoneIcon className="h-5 w-5 text-accent-300" />
          Call
        </a>
        <a
          href={waLink(`Hello ${site.shortName}, I'd like to enquire about your electrical services.`)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-16 flex-col items-center justify-center gap-1 border-x border-white/10 text-xs font-semibold text-white"
        >
          <WhatsAppIcon className="h-5 w-5 text-wa-accent" />
          WhatsApp
        </a>
        <Link
          href="/contact?reason=quote"
          className="flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold text-white"
        >
          <ClipboardIcon className="h-5 w-5 text-accent-300" />
          Get a quote
        </Link>
      </nav>
    </>
  );
}
