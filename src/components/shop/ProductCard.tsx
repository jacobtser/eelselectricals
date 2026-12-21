import Link from "next/link";
import { ArrowRightIcon, WhatsAppIcon } from "@/components/Icons";
import { ProductImage } from "./ProductImages";
import { StockBadge } from "./StockBadge";
import { AddToCartButton } from "./CartButtons";
import {
  brandLabel,
  cleanText,
  formatGHS,
  isPriced,
  productOrderMessage,
  type Product,
} from "@/lib/products";
import { site, waLink } from "@/lib/site";

export function ProductCard({ product, priority }: { product: Product; priority?: boolean }) {
  const name = cleanText(product.name);
  const brand = brandLabel(product);
  const whatsappNumber =
    product.category === "solar" ? site.solarEv.whatsapp : site.whatsapp;
  return (
    <article className="card card-hover group flex h-full flex-col overflow-hidden p-0">
      <Link
        href={`/shop/${product.slug}`}
        className="relative block aspect-[4/3] overflow-hidden bg-ink-950"
        tabIndex={-1}
        aria-hidden="true"
      >
        <ProductImage product={product} eager={priority} zoom artClassName="p-4" />
        {brand && (
          <span className="absolute left-3 top-3 max-w-[85%] truncate rounded-lg bg-ink-950/80 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-mist-200 backdrop-blur">
            {brand}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-bold leading-snug text-white">
            <Link href={`/shop/${product.slug}`} className="hover:text-accent-300">
              {name}
            </Link>
          </h3>
        </div>

        <p className="mt-1.5 text-xs text-mist-400">{product.keySpec}</p>

        <div className="mt-3 flex items-baseline gap-2">
          {isPriced(product) ? (
            <>
              <span className="font-display text-xl font-extrabold text-white">
                {formatGHS(product.price)}
              </span>
              <span className="text-xs text-mist-500">/ {product.unit}</span>
            </>
          ) : (
            <span className="font-display text-base font-bold text-forge-accent-300">
              Price on request
            </span>
          )}
        </div>

        <div className="mt-3">
          <StockBadge status={product.stock} stockLeft={product.stockLeft} />
        </div>

        <div className="mt-5 flex-1" />

        <div className="flex items-center gap-2">
          <AddToCartButton product={product} compact className="flex-1" />
          <a
            href={waLink(productOrderMessage(product, 1), whatsappNumber)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Order ${name} on WhatsApp`}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#25D366]/10 text-wa-accent ring-1 ring-[#25D366]/30 transition-colors hover:bg-[#25D366]/20"
          >
            <WhatsAppIcon className="h-5 w-5" />
          </a>
        </div>
        <Link
          href={`/shop/${product.slug}`}
          className="link-accent mt-3 text-sm"
        >
          View details <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}
