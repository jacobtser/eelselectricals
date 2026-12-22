import Link from "next/link";
import clsx from "clsx";
import { Logo } from "@/components/Logo";
import { InstallAppButton } from "@/components/AppInstall";
import { LogoutButton } from "@/components/LogoutButton";
import type { AdminSession } from "@/lib/auth";
import { can, roleLabels, type Level, type Module, type Role } from "@/lib/staff/roles";
import { SessionKeepAlive } from "./SessionKeepAlive";

type Item = { href: string; label: string; show: (role: Role) => boolean };

const has = (module: Module, level: Level) => (role: Role) => can(role, module, level);

/** Every staff screen, shown only to the roles that can use it. */
const items: Item[] = [
  { href: "/admin", label: "Requests", show: has("quotes", "view") },
  { href: "/admin/dispatch", label: "Dispatch", show: has("quotes", "edit") },
  { href: "/admin/jobs", label: "My jobs", show: (r) => r === "technician" },
  { href: "/admin/deliveries", label: "Deliveries", show: (r) => r === "rider" },
  { href: "/admin/stock", label: "Stock and prices", show: (r) => can(r, "stock", "edit") || can(r, "products", "edit") },
  { href: "/admin/items", label: "Add items", show: has("products", "edit") },
  { href: "/admin/photos", label: "Product photos", show: has("products", "edit") },
  { href: "/admin/site-images", label: "Site pictures", show: has("products", "edit") },
  { href: "/admin/reviews", label: "Reviews", show: has("customers", "edit") },
  { href: "/admin/orders", label: "Shop orders", show: has("orders", "view") },
  { href: "/admin/knowledge", label: "AI learning", show: has("settings", "view") },
  { href: "/admin/team", label: "Team", show: has("staff", "edit") },
  { href: "/admin/activity", label: "Activity log", show: has("staff", "edit") },
  { href: "/admin/readiness", label: "Launch readiness", show: has("settings", "view") },
  { href: "/admin/account", label: "My account", show: () => true },
];

export function AdminBar({ session, current }: { session: AdminSession; current: string }) {
  const visible = items.filter((i) => i.show(session.role));
  return (
    <div>
      <SessionKeepAlive />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Logo />
        <div className="flex items-center gap-3">
          <span className="text-right text-sm leading-tight text-mist-400">
            <span className="block text-mist-200">{session.name}</span>
            <span className="text-xs">{roleLabels[session.role]}</span>
          </span>
          <InstallAppButton
            className="rounded-lg border border-white/10 px-3 py-2 text-sm font-medium text-mist-100 transition-colors hover:border-volt-400/50"
            label="Get the app"
          />
          <LogoutButton />
        </div>
      </div>
      <nav
        aria-label="Team portal"
        className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]"
      >
        {visible.map((i) => {
          const active = i.href === current;
          return (
            <Link
              key={i.href}
              href={i.href}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-volt-500/15 text-accent-300 ring-1 ring-volt-400/30"
                  : "border border-white/10 text-mist-100 hover:border-volt-400/50",
              )}
            >
              {i.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
