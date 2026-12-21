import Link from "next/link";
import clsx from "clsx";
import { WrenchIcon, ArrowRightIcon } from "@/components/Icons";

/**
 * Installation add-on (blueprint steps 5 and 9). Opens the booking form with
 * the item already named; the visit is priced by the team, not here.
 */
export function InstallAddOn({
  productName,
  solar = false,
  className,
}: {
  productName: string;
  solar?: boolean;
  className?: string;
}) {
  const params = new URLSearchParams({
    category: solar ? "solar-backup" : "home-electrical",
    service: `Install: ${productName}`.slice(0, 120),
    type: "appointment",
  });
  return (
    <div className={clsx("rounded-2xl border border-white/10 bg-ink-900/60 p-5", className)}>
      <div className="flex items-start gap-3">
        <span className="icon-chip shrink-0">
          <WrenchIcon className="h-5 w-5" />
        </span>
        <div>
          <h2 className="font-display text-base font-bold text-white">Want it installed?</h2>
          <p className="mt-1 text-sm text-mist-400">
            Book an EELS electrician to fit this item. We confirm the visit price with you before any work.
          </p>
          <Link href={`/book?${params.toString()}`} className="link-accent mt-2 text-sm">
            Book an installation visit <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
