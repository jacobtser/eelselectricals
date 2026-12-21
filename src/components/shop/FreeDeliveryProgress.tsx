import clsx from "clsx";
import { formatGHS } from "@/lib/products";
import { FREE_DELIVERY_THRESHOLD } from "@/lib/shop/settings";

/** Shows how far the cart is from free Greater Accra delivery. Hidden until the owner sets a threshold. */
export function FreeDeliveryProgress({ subtotal, className }: { subtotal: number; className?: string }) {
  if (FREE_DELIVERY_THRESHOLD === null) return null;
  const left = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);
  const pct = Math.min(100, Math.round((subtotal / FREE_DELIVERY_THRESHOLD) * 100));
  return (
    <div className={clsx("rounded-xl border border-white/10 bg-ink-950/60 p-3", className)}>
      <p className="text-xs font-semibold text-mist-200">
        {left === 0
          ? "Your order gets free delivery in Greater Accra."
          : `Add ${formatGHS(left)} more for free delivery in Greater Accra.`}
      </p>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Progress to free delivery"
      >
        <div className="h-full rounded-full bg-instock transition-[width]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
