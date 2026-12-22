import Link from "next/link";
import { SolarEvContact } from "@/components/SolarEvContact";
import { site } from "@/lib/site";
import { ProductCard } from "./ProductCard";
import { ProductArt } from "./ProductArt";
import { byCollection, products, type Product, type ProductArt as ArtId, type CollectionId } from "@/lib/products";
import { departments, shopBrands, type DepartmentId } from "@/lib/shop/catalog";
import { ArrowRightIcon, CheckIcon, ShieldIcon, TagIcon, TruckIcon, WrenchIcon } from "@/components/Icons";

const deptArt: Record<DepartmentId, ArtId> = {
  motors: "changer",
  switches: "socket",
  protection: "mcb",
  cables: "cable",
  conduit: "conduit",
  lighting: "panel",
  solar: "solar",
  generators: "inverter",
  meters: "meter",
  fans: "toolbox",
  pumps: "toolbox",
  security: "exit",
  tools: "toolbox",
  safety: "exit",
  industrial: "controller",
  packs: "dboard",
};

/** Shop front page: hero tiles, trust strip, departments, product rows, brands, installation (blueprint step 2). */
export function ShopHome({ onlinePayments, live }: { onlinePayments: boolean; live: Map<string, Product> }) {
  const tiles = [...departments].sort((a, b) => b.count - a.count).slice(0, 8);
  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="card relative overflow-hidden p-7 sm:p-10">
          <p className="eyebrow">Electrical materials shop</p>
          <h1 className="page-title mt-3 max-w-xl">Genuine parts, trade-trusted brands</h1>
          <p className="lead mt-3 max-w-xl">
            Breakers, cable, lighting, solar and tools from Schneider, ABB, Legrand, MK and Chint. All
            prices in GHS. Order online or on WhatsApp, with delivery across Greater Accra and
            nationwide, or pickup from our {site.location} workshop.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="#all-products" className="btn btn-md btn-primary">
              Browse all products <ArrowRightIcon className="h-4 w-4" />
            </a>
            <Link href="/calculators" className="btn btn-md btn-secondary">
              Sizing calculators
            </Link>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <Link href="/shop?dept=solar" className="card card-hover relative block overflow-hidden p-6">
            <p className="font-display text-lg font-bold text-white">Backup power that keeps the lights on</p>
            <p className="mt-1 max-w-[16rem] text-sm text-mist-400">Solar panels, inverters, batteries and charge controllers</p>
            <span className="link-accent mt-3 text-sm">
              Shop solar <ArrowRightIcon className="h-4 w-4" />
            </span>
            <span aria-hidden className="pointer-events-none absolute -bottom-3 -right-3 h-24 w-32 opacity-60">
              <ProductArt art="solar" />
            </span>
          </Link>
          <Link href="/contact?reason=quote" className="card card-hover block p-6">
            <p className="font-display text-lg font-bold text-white">Contractor? Ask for bulk prices</p>
            <p className="mt-1 text-sm text-mist-400">Send us your materials list and we&apos;ll quote it.</p>
            <span className="link-accent mt-3 text-sm">
              Request a quote <ArrowRightIcon className="h-4 w-4" />
            </span>
          </Link>
        </div>
      </section>

      <SolarEvContact compact />

      {/* Trust strip */}
      <ul className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: CheckIcon, text: "Genuine, trade-trusted brands" },
          { icon: ShieldIcon, text: "Warranty shown on every item" },
          {
            icon: TagIcon,
            text: onlinePayments ? "Pay by Mobile Money or card" : "Pay by Mobile Money after we confirm",
          },
          { icon: TruckIcon, text: "Delivery across Ghana or pickup" },
        ].map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-3 rounded-xl border border-white/10 bg-ink-900/60 px-4 py-3">
            <Icon className="h-5 w-5 shrink-0 text-instock" />
            <span className="font-semibold text-mist-100">{text}</span>
          </li>
        ))}
      </ul>

      {/* Departments */}
      <section aria-labelledby="shop-cats">
        <div className="flex items-end justify-between gap-4">
          <h2 id="shop-cats" className="section-title">
            Shop by department
          </h2>
          <a href="#all-products" className="link-accent text-sm">
            View all
          </a>
        </div>
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tiles.map((d) => (
            <li key={d.id}>
              <Link href={`/shop?dept=${d.id}`} className="card card-hover flex h-full flex-col items-center p-4 text-center">
                <span className="h-16 w-20">
                  <ProductArt art={deptArt[d.id]} />
                </span>
                <span className="mt-2 text-sm font-bold text-white">{d.label}</span>
                <span className="mt-0.5 text-xs text-mist-400">{d.count} items</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <ProductRow title="Best sellers" collection="best-sellers" live={live} />
      <ProductRow title="Lighting deals" collection="deals" live={live} />

      {/* Brands */}
      <section aria-labelledby="shop-brands">
        <h2 id="shop-brands" className="section-title">
          Shop by brand
        </h2>
        <ul className="mt-5 flex flex-wrap gap-2">
          {shopBrands.slice(0, 14).map((b) => (
            <li key={b.name}>
              <Link
                href={`/shop?brand=${encodeURIComponent(b.name)}`}
                className="inline-flex h-11 items-center rounded-xl border border-white/10 bg-ink-900/60 px-4 text-sm font-bold text-mist-100 hover:border-volt-400/50"
              >
                {b.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <ProductRow title="New arrivals" collection="new-arrivals" live={live} />
      <ProductRow title="Emergency essentials" collection="emergency" live={live} />

      {/* Installation */}
      <section className="card flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="flex items-start gap-4">
          <span className="icon-chip">
            <WrenchIcon className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold text-white">Need it installed?</h2>
            <p className="mt-1 text-sm text-mist-400">
              Book a visit from an EELS electrician to fit what you buy.
            </p>
          </div>
        </div>
        <Link href="/book" className="btn btn-md btn-primary">
          Book a visit <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </section>
    </div>
  );
}

const staticSlugs = new Set(products.map((p) => p.slug));

function ProductRow({ title, collection, live }: { title: string; collection: CollectionId; live: Map<string, Product> }) {
  const seen = new Set<string>();
  const items = [
    ...[...live.values()].filter((p) => !staticSlugs.has(p.slug) && p.collections.includes(collection)),
    ...byCollection(collection).flatMap((p) => live.get(p.slug) ?? []),
  ]
    .filter((p) => {
      if (seen.has(p.slug)) return false;
      seen.add(p.slug);
      return true;
    })
    .slice(0, 8);
  if (items.length === 0) return null;
  return (
    <section aria-label={title}>
      <div className="flex items-end justify-between gap-4">
        <h2 className="section-title">{title}</h2>
        <Link href={`/shop?collection=${collection}`} className="link-accent text-sm">
          See all <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </div>
      <ul className="-mx-4 mt-5 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {items.slice(0, 4).map((p) => (
          <li key={p.slug} className="w-[70%] shrink-0 snap-start sm:w-auto">
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}
