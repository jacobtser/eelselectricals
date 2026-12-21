import Link from "next/link";
import { ProductCard } from "./ProductCard";
import { FilterPanel, SortSelect } from "./ListingControls";
import { CloseIcon } from "@/components/Icons";
import { categories, collections, formatGHS } from "@/lib/products";
import { site } from "@/lib/site";
import {
  PAGE_SIZE,
  SORTS,
  departmentLabel,
  getDepartment,
  shopHref,
  type CleanQuery,
  type Listing,
} from "@/lib/shop/catalog";

/** Listing page: filters on the left, chips, sort, product grid and pages (blueprint step 4). */
export function ShopListing({
  listing,
  anchor,
  embedded = false,
}: {
  listing: Listing;
  anchor?: string;
  /** true when shown under the shop front page, which has its own main heading */
  embedded?: boolean;
}) {
  const Heading = embedded ? "h2" : "h1";
  const { query: c, items, total, pages, partial } = listing;
  const dept = getDepartment(c.dept);
  const sub = dept?.subs.find((s) => s.id === c.sub);
  const heading = c.q
    ? `Results for “${c.q}”`
    : sub?.label ?? dept?.label ?? (c.brand ? `${c.brand} products` : collectionTitle(c) ?? "All products");
  const first = (c.page - 1) * PAGE_SIZE + 1;
  const last = Math.min(total, c.page * PAGE_SIZE);

  return (
    <section id={anchor} aria-labelledby="listing-heading" className="scroll-mt-28">
      <nav aria-label="Breadcrumb" className={embedded ? "sr-only" : "text-sm text-mist-400"}>
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="hover:text-accent-300">
              Home
            </Link>
          </li>
          <li aria-hidden>›</li>
          <li>
            <Link href="/shop" className="hover:text-accent-300">
              Shop
            </Link>
          </li>
          {dept && (
            <>
              <li aria-hidden>›</li>
              <li>
                <Link href={`/shop?dept=${dept.id}`} className="hover:text-accent-300">
                  {dept.label}
                </Link>
              </li>
            </>
          )}
          {sub && (
            <>
              <li aria-hidden>›</li>
              <li className="text-mist-200">{sub.label}</li>
            </>
          )}
        </ol>
      </nav>

      <div className="mt-4 grid gap-8 lg:grid-cols-[250px_1fr]">
        {/* Filters */}
        <FilterPanel>
          <Filters listing={listing} />
        </FilterPanel>

        <div>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Heading id="listing-heading" className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                {heading}
              </Heading>
              <p className="mt-1 text-sm text-mist-400" role="status">
                {total === 0
                  ? "No products found"
                  : total <= PAGE_SIZE
                    ? `${total} ${total === 1 ? "product" : "products"}`
                    : `${first}–${last} of ${total} products`}
              </p>
            </div>
            <SortSelect value={c.sort} options={SORTS.map((s) => ({ id: s.id, label: s.label }))} hrefs={Object.fromEntries(SORTS.map((s) => [s.id, shopHref(c, { sort: s.id })]))} />
          </div>

          <Chips c={c} />

          {partial && total > 0 && (
            <p className="mt-4 rounded-xl border border-white/10 bg-ink-900/60 px-4 py-3 text-sm text-mist-300">
              Nothing matched every word, so these are the closest items.
            </p>
          )}

          {items.length > 0 ? (
            <ul className="mt-5 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((p, i) => (
                <li key={p.slug}>
                  <ProductCard product={p} priority={i < 4} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-white/15 p-10 text-center">
              <p className="font-bold text-white">No products match</p>
              <p className="mt-2 text-sm text-mist-400">
                Try fewer filters, or{" "}
                <a
                  href={`https://wa.me/${c.dept === "solar" ? site.solarEv.whatsapp : site.whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-accent"
                >
                  ask us on WhatsApp
                </a>{" "}
                and we can source it.
              </p>
              <Link href="/shop" className="link-accent mt-3 text-sm">
                Clear all filters
              </Link>
            </div>
          )}

          {pages > 1 && <Pagination c={c} pages={pages} />}
        </div>
      </div>
    </section>
  );
}

function collectionTitle(c: CleanQuery): string | null {
  if (c.collection) return collections.find((x) => x.id === c.collection)?.title ?? null;
  if (c.category) return categories.find((x) => x.id === c.category)?.label ?? null;
  return null;
}

function Filters({ listing }: { listing: Listing }) {
  const { query: c, deptCounts, subCounts, brandCounts } = listing;
  const topBrands = brandCounts.slice(0, 10);
  const moreBrands = brandCounts.slice(10);
  return (
    <div className="space-y-6 border-t border-white/10 p-4 lg:border-0 lg:p-0">
      <FilterGroup title="Department">
        <ul className="space-y-0.5">
          {c.dept && (
            <li>
              <Link href={shopHref(c, { dept: "" })} className="block rounded-lg px-2 py-1.5 text-sm text-accent-300 hover:bg-white/5">
                ‹ All departments
              </Link>
            </li>
          )}
          {(c.dept ? deptCounts.filter((d) => d.id === c.dept) : deptCounts).map((d) => (
            <li key={d.id}>
              <FilterLink href={shopHref(c, { dept: d.id })} active={c.dept === d.id && !c.sub} label={d.label} count={d.count} />
              {c.dept === d.id && subCounts.length > 0 && (
                <ul className="ml-3 mt-0.5 space-y-0.5 border-l border-white/10 pl-2">
                  {subCounts.map((s) => (
                    <li key={s.id}>
                      <FilterLink
                        href={shopHref(c, { dept: d.id, sub: c.sub === s.id ? "" : s.id })}
                        active={c.sub === s.id}
                        label={s.label}
                        count={s.count}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </FilterGroup>

      {brandCounts.length > 0 && (
        <FilterGroup title="Brand">
          <ul className="space-y-0.5">
            {topBrands.map((b) => (
              <li key={b.name}>
                <FilterLink
                  href={shopHref(c, { brand: c.brand === b.name ? "" : b.name })}
                  active={c.brand === b.name}
                  label={b.name}
                  count={b.count}
                  check
                />
              </li>
            ))}
          </ul>
          {moreBrands.length > 0 && (
            <details className="mt-1">
              <summary className="cursor-pointer px-2 py-1.5 text-sm font-semibold text-accent-300">
                {moreBrands.length} more brands
              </summary>
              <ul className="space-y-0.5">
                {moreBrands.map((b) => (
                  <li key={b.name}>
                    <FilterLink
                      href={shopHref(c, { brand: c.brand === b.name ? "" : b.name })}
                      active={c.brand === b.name}
                      label={b.name}
                      count={b.count}
                      check
                    />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </FilterGroup>
      )}

      <FilterGroup title="Price (GHS)">
        <form action="/shop" className="flex items-end gap-2">
          {hiddenFields(c, ["min", "max"]).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <label className="block flex-1">
            <span className="text-xs text-mist-400">Min</span>
            <input
              name="min"
              inputMode="numeric"
              defaultValue={c.min ?? ""}
              className="mt-1 h-11 w-full rounded-lg border border-white/10 bg-ink-950/70 px-2.5 text-base text-white sm:text-sm"
            />
          </label>
          <label className="block flex-1">
            <span className="text-xs text-mist-400">Max</span>
            <input
              name="max"
              inputMode="numeric"
              defaultValue={c.max ?? ""}
              className="mt-1 h-11 w-full rounded-lg border border-white/10 bg-ink-950/70 px-2.5 text-base text-white sm:text-sm"
            />
          </label>
          <button type="submit" className="h-11 rounded-lg border border-white/15 px-3 text-sm font-semibold text-white hover:bg-white/5">
            Go
          </button>
        </form>
        <p className="mt-2 text-xs text-mist-500">Items priced on request are left out when you set a price.</p>
      </FilterGroup>

      <FilterGroup title="Availability">
        <ul className="space-y-0.5">
          <li>
            <FilterLink href={shopHref(c, { stock: c.stock ? "" : "in" })} active={!!c.stock} label="In stock now" check />
          </li>
          <li>
            <FilterLink href={shopHref(c, { priced: !c.priced })} active={c.priced} label="Price shown online" check />
          </li>
        </ul>
      </FilterGroup>
    </div>
  );
}

function hiddenFields(c: CleanQuery, skip: (keyof CleanQuery)[]): [string, string][] {
  const out: [string, string][] = [];
  const keys: (keyof CleanQuery)[] = ["q", "dept", "sub", "brand", "category", "collection", "stock", "priced", "min", "max", "sort"];
  for (const k of keys) {
    if (skip.includes(k)) continue;
    const v = c[k];
    if (v === "" || v === null || v === false || (k === "sort" && v === "best")) continue;
    out.push([k, v === true ? "1" : String(v)]);
  }
  return out;
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="px-2 text-xs font-bold uppercase tracking-wider text-mist-400">{title}</h2>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function FilterLink({
  href,
  active,
  label,
  count,
  check,
}: {
  href: string;
  active: boolean;
  label: string;
  count?: number;
  check?: boolean;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={`flex min-h-9 items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-white/5 ${
        active ? "font-bold text-white" : "text-mist-300"
      }`}
    >
      {check && (
        <span
          aria-hidden
          className={`grid h-4 w-4 shrink-0 place-items-center rounded border text-[10px] ${
            active ? "border-buy bg-buy text-on-buy" : "border-white/25"
          }`}
        >
          {active ? "✓" : ""}
        </span>
      )}
      <span className="flex-1">{label}</span>
      {typeof count === "number" && <span className="text-xs text-mist-500">{count}</span>}
    </Link>
  );
}

function Chips({ c }: { c: CleanQuery }) {
  const chips: { label: string; href: string }[] = [];
  if (c.q) chips.push({ label: `“${c.q}”`, href: shopHref(c, { q: "" }) });
  if (c.dept) chips.push({ label: departmentLabel(c.dept), href: shopHref(c, { dept: "" }) });
  if (c.sub) chips.push({ label: getDepartment(c.dept)?.subs.find((s) => s.id === c.sub)?.label ?? c.sub, href: shopHref(c, { sub: "" }) });
  if (c.brand) chips.push({ label: c.brand, href: shopHref(c, { brand: "" }) });
  if (c.collection) chips.push({ label: collections.find((x) => x.id === c.collection)?.title ?? c.collection, href: shopHref(c, { collection: "" }) });
  if (c.category) chips.push({ label: categories.find((x) => x.id === c.category)?.label ?? c.category, href: shopHref(c, { category: "" }) });
  if (c.stock) chips.push({ label: "In stock now", href: shopHref(c, { stock: "" }) });
  if (c.priced) chips.push({ label: "Price shown online", href: shopHref(c, { priced: false }) });
  if (c.min !== null) chips.push({ label: `From ${formatGHS(c.min)}`, href: shopHref(c, { min: null }) });
  if (c.max !== null) chips.push({ label: `Up to ${formatGHS(c.max)}`, href: shopHref(c, { max: null }) });
  if (chips.length === 0) return null;
  return (
    <ul className="mt-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
      {chips.map((chip) => (
        <li key={chip.label}>
          <Link
            href={chip.href}
            scroll={false}
            aria-label={`Remove filter ${chip.label}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 pl-3 pr-2 text-sm text-mist-100 hover:border-red-300/50"
          >
            {chip.label} <CloseIcon className="h-3.5 w-3.5" />
          </Link>
        </li>
      ))}
      {chips.length > 1 && (
        <li>
          <Link href="/shop" className="px-2 text-sm font-semibold text-accent-300 hover:underline">
            Clear all
          </Link>
        </li>
      )}
    </ul>
  );
}

function Pagination({ c, pages }: { c: CleanQuery; pages: number }) {
  const nums = new Set<number>([1, pages, c.page - 1, c.page, c.page + 1]);
  const list = [...nums].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const cell = "grid h-11 min-w-11 place-items-center rounded-lg px-3 text-sm font-semibold";
  return (
    <nav aria-label="Pages" className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
      {c.page > 1 && (
        <Link href={shopHref(c, { page: c.page - 1 })} className={`${cell} border border-white/10 text-white hover:bg-white/5`}>
          ‹ Previous
        </Link>
      )}
      {list.map((n, i) => (
        <span key={n} className="contents">
          {i > 0 && n - list[i - 1] > 1 && <span className="px-1 text-mist-500">…</span>}
          <Link
            href={shopHref(c, { page: n })}
            aria-current={n === c.page ? "page" : undefined}
            className={`${cell} ${n === c.page ? "bg-buy text-on-buy" : "border border-white/10 text-white hover:bg-white/5"}`}
          >
            {n}
          </Link>
        </span>
      ))}
      {c.page < pages && (
        <Link href={shopHref(c, { page: c.page + 1 })} className={`${cell} border border-white/10 text-white hover:bg-white/5`}>
          Next ›
        </Link>
      )}
    </nav>
  );
}
