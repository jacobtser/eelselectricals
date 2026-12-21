"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Renders customer-facing chrome (header, footer, chat buttons) everywhere
 * except the staff portal, which has its own screens (Team Login blueprint:
 * staff entry kept off customer pages).
 */
export function PublicOnly({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;
  return <>{children}</>;
}
