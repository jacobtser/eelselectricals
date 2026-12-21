"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart, useCartLines } from "@/lib/cart";
import { brandNames, cleanText, formatGHS, isPriced, type Product } from "@/lib/products";
import { FreeDeliveryProgress } from "@/components/shop/FreeDeliveryProgress";
import { site, waLink } from "@/lib/site";
import { ProductImage } from "@/components/shop/ProductImages";
import { QuantityStepper } from "@/components/shop/QuantityStepper";
import { StockBadge } from "@/components/shop/StockBadge";
import { PaymentDetails } from "@/components/PaymentDetails";
import {
  ArrowRightIcon,
  CartIcon,
  CheckIcon,
  MailIcon,
  PhoneIcon,
  ShieldIcon,
  TrashIcon,
  TruckIcon,
  WhatsAppIcon,
} from "@/components/Icons";

const FULFILMENT_OPTIONS = [
  { id: "delivery-accra", label: "Delivery — Greater Accra", note: "Same/next day" },
  { id: "delivery-nationwide", label: "Delivery — Nationwide", note: "2–4 working days" },
  { id: "pickup", label: "Pickup from workshop", note: site.location },
] as const;

export function CartContents({
  paystackEnabled = false,
  paystackTestMode = false,
}: {
  paystackEnabled?: boolean;
  paystackTestMode?: boolean;
}) {
  const { ready, subtotal, clear, remove, setQty } = useCart();
  const lines = useCartLines();
  const [fulfilment, setFulfilment] = useState<string>(FULFILMENT_OPTIONS[0].id);
  const [details, setDetails] = useState({
    name: "",
    phone: "",
    email: "",
    location: "",
  });
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");

  if (!ready) {
    return (
      <div className="rounded-2xl border border-white/10 bg-ink-900/60 p-10 text-center text-mist-400">
        Loading your cart…
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 bg-ink-900/40 p-12 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-volt-500/10 text-accent-300 ring-1 ring-volt-400/20">
          <CartIcon className="h-7 w-7" />
        </span>
        <h2 className="mt-5 font-display text-xl font-bold text-white">Your cart is empty</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-mist-400">
          Browse the shop for breakers, cable, lighting, solar and tools — or ask us on WhatsApp
          if you can&apos;t find what you need.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-volt-400 to-volt-600 px-5 py-3 font-bold text-on-accent transition-transform hover:-translate-y-0.5"
          >
            Browse the shop <ArrowRightIcon className="h-4 w-4" />
          </Link>
          <a
            href={waLink("Hello EELS, I'm looking for an electrical item — can you help?")}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-5 py-3 font-bold text-[#052e16] transition-transform hover:-translate-y-0.5"
          >
            <WhatsAppIcon className="h-5 w-5" /> Ask on WhatsApp
          </a>
        </div>
      </div>
    );
  }

  const outLines = lines.filter((l) => l.product.stock === "out");
  const quoteOnlyLines = lines.filter((l) => !isPriced(l.product) && l.product.stock !== "out");
  const detailsComplete = details.name.trim() !== "" && details.phone.trim() !== "";
  const canPayOnline = paystackEnabled && quoteOnlyLines.length === 0 && outLines.length === 0;
  const hasSolar = lines.some((l) => l.product.category === "solar");
  const orderWhatsApp = hasSolar ? site.solarEv.whatsapp : site.whatsapp;

  const orderMessage = () => {
    const priced = lines.filter((l) => isPriced(l.product) && l.product.stock !== "out");
    const parts: string[] = [
      `Hello ${site.shortName}, I'd like to place an order request:`,
      "",
      ...priced.map((l) => {
        const total = (l.product.price ?? 0) * l.item.qty;
        return `• ${cleanText(l.product.name)}${brandNote(l.product)}\n  ${l.item.qty} × ${l.product.unit} @ ${formatGHS(l.product.price ?? 0)} = ${formatGHS(total)}\n  SKU: ${l.product.sku}`;
      }),
      "",
      `Items total: ${formatGHS(priced.reduce((s, l) => s + (l.product.price ?? 0) * l.item.qty, 0))}`,
    ];
    if (quoteOnlyLines.length > 0) {
      parts.push(
        "",
        "Also requesting availability/price for:",
        ...quoteOnlyLines.map((l) => `• ${cleanText(l.product.name)}${brandNote(l.product)} — SKU: ${l.product.sku}`),
      );
    }
    const fulfil = FULFILMENT_OPTIONS.find((f) => f.id === fulfilment);
    parts.push("", `Fulfilment: ${fulfil?.label ?? "Delivery"}`);
    if (details.name.trim()) parts.push(`Name: ${details.name.trim()}`);
    if (details.phone.trim()) parts.push(`Phone: ${details.phone.trim()}`);
    if (details.email.trim()) parts.push(`Email: ${details.email.trim()}`);
    if (details.location.trim()) parts.push(`Location: ${details.location.trim()}`);
    return parts.join("\n");
  };

  async function payWithPaystack() {
    setPayError("");

    if (!details.name.trim() || !details.email.trim() || !details.phone.trim()) {
      setPayError("Enter your name, email and phone number to pay online.");
      return;
    }

    setPaying(true);
    try {
      const res = await fetch("/api/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: lines.map(({ item }) => ({ slug: item.slug, qty: item.qty })),
          customer: {
            name: details.name.trim(),
            email: details.email.trim(),
            phone: details.phone.trim(),
            location: details.location.trim(),
          },
          fulfilment,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
        authorizationUrl?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.authorizationUrl) {
        setPayError(
          data?.message ??
            "We couldn't start the payment. Please try again or send your order on WhatsApp.",
        );
        return;
      }

      window.location.assign(data.authorizationUrl);
    } catch {
      setPayError("Network error. Please try again or send your order on WhatsApp.");
    } finally {
      setPaying(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_0.9fr] lg:items-start">
      {/* Line items */}
      <div className="space-y-4">
        {lines.map(({ item, product }) => {
          const lineTotal = isPriced(product) ? product.price * item.qty : null;
          return (
            <article
              key={item.slug}
              className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-ink-900/60 p-4 sm:flex-row sm:items-center"
            >
              <Link
                href={`/shop/${product.slug}`}
                className="h-24 w-full shrink-0 overflow-hidden rounded-xl bg-ink-950 sm:w-28"
                aria-hidden="true"
                tabIndex={-1}
              >
                <ProductImage product={product} />
              </Link>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="text-sm font-bold text-white">
                    <Link href={`/shop/${product.slug}`} className="hover:text-accent-300">
                      {cleanText(product.name)}
                    </Link>
                  </h2>
                  <button
                    type="button"
                    onClick={() => remove(item.slug)}
                    aria-label={`Remove ${cleanText(product.name)} from cart`}
                    className="rounded-lg p-1.5 text-mist-400 transition-colors hover:bg-white/5 hover:text-red-300"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-0.5 text-xs text-mist-400">
                  {[brandNames(product).slice(0, 3).join(" / "), product.keySpec, product.sku]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <StockBadge status={product.stock} stockLeft={product.stockLeft} />
                  {isPriced(product) && (
                    <span className="text-xs text-mist-400">
                      {formatGHS(product.price)} / {product.unit}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <QuantityStepper
                    qty={item.qty}
                    onChange={(n) => setQty(item.slug, n)}
                  />
                  <p className="font-display text-lg font-extrabold text-white">
                    {lineTotal !== null ? formatGHS(lineTotal) : "Quote on request"}
                  </p>
                </div>
              </div>
            </article>
          );
        })}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-300 hover:underline"
          >
            <ArrowRightIcon className="h-4 w-4 rotate-180" /> Continue shopping
          </Link>
          <button
            type="button"
            onClick={clear}
            className="text-sm font-semibold text-mist-400 transition-colors hover:text-red-300"
          >
            Clear cart
          </button>
        </div>
      </div>

      {/* Summary / order request */}
      <aside className="rounded-2xl border border-white/10 bg-ink-900/60 p-6 lg:sticky lg:top-28">
        <h2 className="font-display text-lg font-bold text-white">Order summary</h2>

        <dl className="mt-4 space-y-2.5 text-sm">
          <div className="flex items-baseline justify-between">
            <dt className="text-mist-400">
              Items ({lines.reduce((n, l) => n + l.item.qty, 0)})
            </dt>
            <dd className="font-semibold text-white">{formatGHS(subtotal)}</dd>
          </div>
          <div className="flex items-baseline justify-between">
            <dt className="text-mist-400">Delivery</dt>
            <dd className="text-mist-300">Confirmed on WhatsApp</dd>
          </div>
        </dl>

        <div className="mt-4 flex items-baseline justify-between border-t border-white/10 pt-4">
          <span className="font-semibold text-white">Estimated total</span>
          <span className="font-display text-2xl font-extrabold text-white">
            {formatGHS(subtotal)}
          </span>
        </div>
        {quoteOnlyLines.length > 0 && (
          <p className="mt-2 text-xs text-mist-400">
            {quoteOnlyLines.length} on-request item
            {quoteOnlyLines.length > 1 ? "s" : ""} excluded — priced separately.
          </p>
        )}
        {outLines.length > 0 && (
          <p className="mt-2 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            {outLines.length === 1 ? "One item is" : `${outLines.length} items are`} out of stock now. Remove{" "}
            {outLines.length === 1 ? "it" : "them"} to pay online, or ask us on WhatsApp when{" "}
            {outLines.length === 1 ? "it" : "they"} will be back.
          </p>
        )}
        <FreeDeliveryProgress subtotal={subtotal} className="mt-4" />

        {/* Fulfilment */}
        <fieldset className="mt-6">
          <legend className="text-xs font-semibold uppercase tracking-wider text-mist-400">
            Delivery or pickup
          </legend>
          <div className="mt-3 space-y-2">
            {FULFILMENT_OPTIONS.map((opt) => (
              <label
                key={opt.id}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors ${
                  fulfilment === opt.id
                    ? "border-volt-400/60 bg-volt-500/5"
                    : "border-white/10 hover:border-white/20"
                }`}
              >
                <input
                  type="radio"
                  name="fulfilment"
                  value={opt.id}
                  checked={fulfilment === opt.id}
                  onChange={() => setFulfilment(opt.id)}
                  className="accent-volt-400"
                />
                <span className="flex-1 text-sm font-medium text-white">{opt.label}</span>
                <span className="text-xs text-mist-400">{opt.note}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {/* Contact details */}
        <div className="mt-6 space-y-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-mist-400">
              Your name
            </span>
            <input
              type="text"
              value={details.name}
              onChange={(e) => setDetails((d) => ({ ...d, name: e.target.value }))}
              placeholder="Kwame Mensah"
              className="w-full rounded-xl border border-white/10 bg-ink-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-mist-500 focus:border-volt-400/60 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-mist-400">
              Phone number
            </span>
            <input
              type="tel"
              value={details.phone}
              onChange={(e) => setDetails((d) => ({ ...d, phone: e.target.value }))}
              placeholder="024 000 0000"
              className="w-full rounded-xl border border-white/10 bg-ink-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-mist-500 focus:border-volt-400/60 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-mist-400">
              Email {paystackEnabled && <span className="normal-case text-mist-500">(required for online payment)</span>}
            </span>
            <input
              type="email"
              value={details.email}
              onChange={(e) => setDetails((d) => ({ ...d, email: e.target.value }))}
              placeholder="kwame@example.com"
              autoComplete="email"
              className="w-full rounded-xl border border-white/10 bg-ink-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-mist-500 focus:border-volt-400/60 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-mist-400">
              Location / landmark
            </span>
            <input
              type="text"
              value={details.location}
              onChange={(e) => setDetails((d) => ({ ...d, location: e.target.value }))}
              placeholder="East Legon, near A&C Mall"
              className="w-full rounded-xl border border-white/10 bg-ink-950/70 px-3.5 py-2.5 text-sm text-white placeholder:text-mist-500 focus:border-volt-400/60 focus:outline-none"
            />
          </label>
        </div>

        {/* Actions */}
        {paystackEnabled && (
          <div className="mt-6">
            {paystackTestMode && (
              <p className="mb-3 rounded-lg border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-200">
                Paystack test mode is active. Use a test card or test Mobile Money number — no real
                money will be charged.
              </p>
            )}
            {canPayOnline ? (
              <>
                <button
                  type="button"
                  onClick={payWithPaystack}
                  disabled={paying}
                  aria-busy={paying}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-volt-400 to-volt-600 px-5 py-3.5 font-bold text-on-accent transition-transform hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-70"
                >
                  <ShieldIcon className="h-5 w-5" />
                  {paying ? "Opening Paystack…" : `Pay ${formatGHS(subtotal)} securely`}
                </button>
                <p className="mt-2 text-center text-xs leading-relaxed text-mist-500">
                  Card or Mobile Money via Paystack. You&apos;ll be redirected to Paystack&apos;s
                  secure checkout.
                </p>
              </>
            ) : (
              <p className="rounded-xl border border-forge-400/20 bg-forge-500/10 px-3 py-2.5 text-xs leading-relaxed text-forge-accent-200">
                This cart includes items priced on request. Send the order on WhatsApp so we can
                confirm those prices before payment.
              </p>
            )}
            {payError && (
              <p
                role="alert"
                className="mt-2 rounded-lg border border-red-400/25 bg-red-500/10 px-3 py-2 text-xs leading-relaxed text-red-200"
              >
                {payError}
              </p>
            )}
          </div>
        )}

        <div className={paystackEnabled ? "mt-6 border-t border-white/10 pt-5" : "mt-6"}>
          <a
            href={waLink(orderMessage(), orderWhatsApp)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 py-3.5 font-bold text-[#052e16] transition-transform hover:-translate-y-0.5"
          >
            <WhatsAppIcon className="h-5 w-5" />{" "}
            {hasSolar ? "Send order to Solar & EV specialist" : "Send order via WhatsApp"}
          </a>
          {!detailsComplete && (
            <p className="mt-2 text-center text-xs text-mist-500">
              Tip: add your name and phone so we can confirm your order faster.
            </p>
          )}
        </div>

        {hasSolar && (
          <p className="mt-3 rounded-lg border border-forge-400/20 bg-forge-500/10 px-3 py-2 text-xs leading-relaxed text-forge-accent-200">
            Your cart includes solar/backup equipment, so this order goes straight to our solar
            &amp; EV specialist on {site.solarEv.label}.
          </p>
        )}

        <p className="mt-4 text-xs leading-relaxed text-mist-500">
          {canPayOnline ? (
            <>
              Pay online securely through Paystack, or send an order request on WhatsApp. We
              confirm stock and delivery before dispatch.
            </>
          ) : (
            <>
              This is an <strong className="text-mist-300">order request</strong>, not a payment.
              Our team confirms stock and the final amount on WhatsApp, then agrees the payment
              method (mobile money, bank transfer or cash on delivery/pickup).
            </>
          )}
        </p>

        {!canPayOnline && <PaymentDetails compact className="mt-5" />}

        <ul className="mt-5 space-y-2.5 border-t border-white/10 pt-5 text-sm text-mist-300">
          <li className="flex items-center gap-2.5">
            <TruckIcon className="h-4 w-4 shrink-0 text-accent-400" /> Greater Accra &amp; nationwide
            delivery
          </li>
          <li className="flex items-center gap-2.5">
            <CheckIcon className="h-4 w-4 shrink-0 text-forge-accent-400" /> Genuine, boxed stock only
          </li>
          <li className="flex items-center gap-2.5">
            <PhoneIcon className="h-4 w-4 shrink-0 text-emerald-400" /> Prefer to talk?{" "}
            <a href={`tel:${site.phones[0].tel}`} className="hover:text-accent-300">
              {site.phones[0].label}
            </a>
          </li>
          {site.email && (
            <li className="flex items-center gap-2.5">
              <MailIcon className="h-4 w-4 shrink-0 text-mist-400" /> {site.email}
            </li>
          )}
        </ul>
      </aside>
    </div>
  );
}

/** " (Schneider / ABB)" for order messages, or nothing when no brand is named. */
function brandNote(p: Product): string {
  const list = brandNames(p);
  return list.length ? ` (${list.slice(0, 3).join(" / ")})` : "";
}
