"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { useCart } from "@/lib/cart";
import { BoxIcon, CartIcon, HomeIcon, PhoneIcon, SearchIcon } from "@/components/Icons";

export function isShopPath(pathname: string): boolean {
  return (
    pathname === "/shop" ||
    pathname.startsWith("/shop/") ||
    pathname.startsWith("/cart") ||
    pathname.startsWith("/calculators")
  );
}

/** Bottom tab bar on phones for the shop pages (blueprint step 7). */
export function ShopTabBar() {
  const pathname = usePathname() ?? "/";
  const { count, ready } = useCart();
  const tabs = [
    { href: "/", label: "Home", icon: HomeIcon, active: false },
    { href: "/shop", label: "Shop", icon: BoxIcon, active: pathname === "/shop" || pathname.startsWith("/shop/") },
    { href: "/shop#shop-search", label: "Search", icon: SearchIcon, active: false },
    { href: "/cart", label: "Cart", icon: CartIcon, active: pathname.startsWith("/cart") },
    { href: "/contact", label: "Help", icon: PhoneIcon, active: false },
  ];
  return (
    <>
      <div aria-hidden className="h-16 sm:hidden" />
      <nav
        aria-label="Shop"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-white/10 bg-ink-900/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden"
      >
        {tabs.map(({ href, label, icon: Icon, active }) => (
          <Link
            key={label}
            href={href}
            aria-current={active ? "page" : undefined}
            className={clsx(
              "relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold",
              active ? "text-accent-300" : "text-mist-200",
            )}
            onClick={() => {
              if (label === "Search") {
                window.setTimeout(() => document.getElementById("shop-search-input")?.focus(), 50);
              }
            }}
          >
            <Icon className="h-5 w-5" />
            {label}
            {label === "Cart" && ready && count > 0 && (
              <span className="absolute right-[22%] top-2 grid min-w-5 place-items-center rounded-full bg-buy px-1 text-[10px] font-extrabold leading-5 text-on-buy">
                {count > 99 ? "99+" : count}
              </span>
            )}
          </Link>
        ))}
      </nav>
    </>
  );
}
