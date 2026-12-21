import Link from "next/link";
import { departments } from "@/lib/shop/catalog";
import { site } from "@/lib/site";
import { FREE_DELIVERY_THRESHOLD } from "@/lib/shop/settings";
import { formatGHS } from "@/lib/products";
import { ShopSearch } from "./ShopSearch";

const EMERGENCY = site.emergencyPhone;

/** Navy promo bar, search with department picker, and the department menu (blueprint steps 2 and 3). */
export function ShopChrome({ q = "", dept = "" }: { q?: string; dept?: string }) {
  return (
    <div className="border-b border-white/10">
      <div className="bg-navy text-[13px] text-[#e8f0fa]">
        <div className="shell flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2">
          <p>
            {FREE_DELIVERY_THRESHOLD !== null
              ? `Free delivery in Greater Accra over ${formatGHS(FREE_DELIVERY_THRESHOLD)}`
              : `Delivery across Greater Accra and nationwide, or pickup in ${site.location}`}
          </p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a href={`tel:${EMERGENCY.tel}`} className="font-semibold text-[#ffffff] hover:underline">
              Emergency: {EMERGENCY.label}
            </a>
            <Link href="/track" className="hover:underline">
              Track a request
            </Link>
            <Link href="/contact" className="hover:underline">
              Help
            </Link>
          </p>
        </div>
      </div>

      <div className="shell py-4">
        <ShopSearch
          departments={departments.map((d) => ({ id: d.id, short: d.short, label: d.label }))}
          initialQuery={q}
          initialDept={dept}
        />
      </div>

      <DepartmentMenu current={dept} />
    </div>
  );
}

function DepartmentMenu({ current }: { current: string }) {
  return (
    <nav aria-label="Shop departments" className="shell">
      <ul className="-mx-1 flex gap-1 overflow-x-auto pb-3 text-sm [scrollbar-width:thin] lg:flex-wrap lg:overflow-visible">
        <li>
          <Link
            href="/shop"
            className="inline-flex h-10 items-center whitespace-nowrap rounded-lg px-3 font-semibold text-mist-200 hover:bg-white/5"
          >
            All departments
          </Link>
        </li>
        {departments.map((d, i) => (
          <li key={d.id} className="group relative">
            <Link
              href={`/shop?dept=${d.id}`}
              aria-current={current === d.id ? "true" : undefined}
              className={`inline-flex h-10 items-center whitespace-nowrap rounded-lg px-3 font-semibold hover:bg-white/5 ${
                current === d.id ? "bg-white/10 text-white" : "text-mist-300"
              }`}
            >
              {d.short}
            </Link>
            {d.subs.length > 0 && (
              <div
                className={`absolute top-full z-40 hidden w-72 rounded-xl border border-white/10 bg-ink-900 p-4 shadow-2xl lg:group-focus-within:block lg:group-hover:block ${
                  i >= departments.length - 4 ? "right-0" : "left-0"
                }`}
              >
                <p className="font-display text-sm font-bold text-white">{d.label}</p>
                <p className="mt-1 text-xs text-mist-400">{d.blurb}</p>
                <ul className="mt-3 space-y-0.5">
                  {d.subs.map((s) => (
                    <li key={s.id}>
                      <Link
                        href={`/shop?dept=${d.id}&sub=${s.id}`}
                        className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm text-mist-200 hover:bg-white/5 hover:text-white"
                      >
                        {s.label}
                        <span className="text-xs text-mist-500">{s.count}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link href={`/shop?dept=${d.id}`} className="link-accent mt-3 text-sm">
                  Shop all {d.count} items
                </Link>
              </div>
            )}
          </li>
        ))}
        <li>
          <Link
            href="/calculators"
            className="inline-flex h-10 items-center whitespace-nowrap rounded-lg px-3 font-semibold text-mist-300 hover:bg-white/5"
          >
            Calculators
          </Link>
        </li>
        <li>
          <Link
            href="/contact?reason=quote"
            className="inline-flex h-10 items-center whitespace-nowrap rounded-lg px-3 font-semibold text-accent-300 hover:bg-white/5"
          >
            Get a quote
          </Link>
        </li>
      </ul>
    </nav>
  );
}
