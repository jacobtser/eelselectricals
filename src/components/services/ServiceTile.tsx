import Link from "next/link";
import type { ServiceGroup } from "@/lib/site";
import { fromPrice, getServiceDetail } from "@/lib/services";
import { ServiceArt } from "@/components/ServiceArt";
import { ArrowRightIcon, iconByName } from "@/components/Icons";

/** Service card for the hub: picture, price guide, and one-tap booking. */
export function ServiceTile({ group }: { group: ServiceGroup }) {
  const Icon = iconByName[group.icon];
  const detail = getServiceDetail(group.id);
  const price = fromPrice(group.id);
  const book = group.id === "emergency" ? "/services/emergency" : `/book?category=${group.id}`;
  return (
    <article className="media-card group relative flex h-full flex-col">
      <div className="relative aspect-[16/9] overflow-hidden border-b border-white/5">
        <ServiceArt id={group.id} className="transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none" />
        <span className="absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full border border-volt-400/30 bg-ink-950/90 text-accent-300">
          <Icon className="h-5 w-5" />
        </span>
        {detail?.number && (
          <span className="absolute left-3 top-3 rounded-full bg-ink-950/90 px-2.5 py-1 font-mono text-xs text-mist-200">{detail.number}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-lg font-extrabold text-white">
          <Link href={`/services/${group.id}`} className="hover:text-accent-300">
            {group.title}
          </Link>
        </h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-mist-300">{group.blurb}</p>
        <p className="mt-3 text-sm font-semibold text-white">{price ?? "Price after a quick review"}</p>
        {detail?.confirmFirst && <p className="mt-1 text-xs text-amber-300">We confirm the right team before quoting.</p>}
        <div className="mt-4 flex gap-2">
          <Link href={`/services/${group.id}`} className="btn btn-secondary btn-sm flex-1">
            Details
          </Link>
          <Link href={book} className="btn btn-primary btn-sm flex-1">
            {group.id === "emergency" ? "Get help" : "Book / Get quote"} <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}
