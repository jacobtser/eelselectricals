"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { reasons, emergencyWaLink, solarWaLink, type ReasonId } from "@/lib/contact";
import { serviceGroups, site, waLink } from "@/lib/site";
import { useCart } from "@/lib/cart";
import { formatGHS, getProduct } from "@/lib/products";
import {
  ArrowRightIcon,
  BoltIcon,
  CalendarIcon,
  CartIcon,
  ClipboardIcon,
  MailIcon,
  PhoneIcon,
  SunIcon,
  WhatsAppIcon,
} from "@/components/Icons";
import { ContactForm } from "./ContactForm";

const reasonIcons: Record<ReasonId, (p: { className?: string }) => React.ReactNode> = {
  emergency: BoltIcon,
  quote: ClipboardIcon,
  book: CalendarIcon,
  materials: CartIcon,
  solar: SunIcon,
  question: MailIcon,
};

export function ContactHub({ initialReason }: { initialReason?: ReasonId }) {
  const [reason, setReason] = useState<ReasonId | null>(initialReason ?? null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  function choose(id: ReasonId) {
    setReason(id);
    // Bring the chosen form into view on phones, where it sits below the cards.
    window.requestAnimationFrame(() =>
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  return (
    <div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="list">
        {reasons.map((r) => {
          const Icon = reasonIcons[r.id];
          const active = reason === r.id;
          const emergency = r.id === "emergency";
          return (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => choose(r.id)}
                aria-pressed={active}
                aria-controls="contact-panel"
                className={clsx(
                  "card card-p5 flex h-full w-full items-start gap-4 text-left transition-colors",
                  active
                    ? emergency
                      ? "[--card-border:rgb(248_113_113/0.7)] [--card-bg:rgb(239_68_68/0.1)]"
                      : "[--card-border:var(--theme-accent-400)]"
                    : "hover:[--card-border:color-mix(in_srgb,var(--theme-accent-400)_50%,transparent)]",
                )}
              >
                <span
                  className={clsx(
                    "icon-chip",
                    emergency && "bg-red-500/15 text-red-300 shadow-[inset_0_0_0_1px_rgb(248_113_113/0.35)]",
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-bold text-white">{r.title}</span>
                  <span className="mt-0.5 block text-sm text-mist-400">{r.hint}</span>
                  <span className="mt-2 block text-xs font-semibold text-mist-500">→ {r.goesTo}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div
        id="contact-panel"
        ref={panelRef}
        className="scroll-mt-28"
        aria-live="polite"
      >
        {reason && (
          <div
            className={clsx(
              "card card-p6 sm:card-p8 mt-6",
              reason === "emergency" && "[--card-border:rgb(248_113_113/0.45)]",
            )}
          >
            <Panel reason={reason} />
          </div>
        )}
      </div>
    </div>
  );
}

function Panel({ reason }: { reason: ReasonId }) {
  switch (reason) {
    case "emergency":
      return <EmergencyPanel />;
    case "book":
      return <BookPanel />;
    case "materials":
      return <MaterialsPanel />;
    case "solar":
      return (
        <div className="grid gap-8 lg:grid-cols-[1fr_auto]">
          <ContactForm key="solar" reason="solar" />
          <div className="lg:w-64">
            <p className="text-sm text-mist-400">Prefer to chat now?</p>
            <a
              href={solarWaLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-wa mt-3 w-full"
            >
              <WhatsAppIcon className="h-5 w-5" /> WhatsApp {site.solarEv.label}
            </a>
          </div>
        </div>
      );
    default:
      return <ContactForm key={reason} reason={reason} />;
  }
}

function EmergencyPanel() {
  return (
    <div>
      <h3 className="font-display text-2xl font-extrabold text-white">Emergency right now</h3>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <a href={`tel:${site.emergencyPhone.tel}`} className="btn btn-lg bg-red-600 text-[#fff] hover:bg-red-500">
          <PhoneIcon className="h-5 w-5" /> Call {site.emergencyPhone.label}
        </a>
        <a href={emergencyWaLink()} target="_blank" rel="noopener noreferrer" className="btn btn-wa btn-lg">
          <WhatsAppIcon className="h-5 w-5" /> WhatsApp your location
        </a>
      </div>
      <p className="mt-3 text-sm text-mist-400">{site.emergency}.</p>
      <div className="mt-5 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-200">
        <strong className="text-amber-100">Stay safe:</strong> if you smell burning or see sparks or
        smoke, switch off at the main breaker only if it is safe to reach, and keep everyone away. If
        there is a fire, leave the building and call the Fire Service on 192.
      </div>
    </div>
  );
}

function BookPanel() {
  return (
    <div>
      <h3 className="font-display text-xl font-extrabold text-white">Book a visit</h3>
      <p className="mt-1 text-sm text-mist-400">
        Choose the kind of visit. You&apos;ll pick a day and time on the next page.
      </p>
      <ul className="mt-5 grid gap-2 sm:grid-cols-2">
        {serviceGroups
          .filter((g) => g.tier === "core" && g.id !== "emergency")
          .map((g) => (
            <li key={g.id}>
              <Link
                href={`/book?type=appointment&category=${encodeURIComponent(g.id)}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 px-4 py-3.5 font-semibold text-white transition-colors hover:border-volt-400/60"
              >
                {g.title} <ArrowRightIcon className="h-4 w-4 text-accent-300" />
              </Link>
            </li>
          ))}
      </ul>
      <Link href="/book" className="link-accent mt-4 text-sm">
        Not sure? Open the full booking form <ArrowRightIcon className="h-4 w-4" />
      </Link>
    </div>
  );
}

function MaterialsPanel() {
  const { items, subtotal } = useCart();
  const lines = items
    .map((it) => {
      const p = getProduct(it.slug);
      return p ? `• ${p.name} (${p.sku}) × ${it.qty}` : null;
    })
    .filter(Boolean);
  const message = lines.length
    ? `Hello ${site.shortName}, I'd like to order:\n\n${lines.join("\n")}\n\nCart total: ${formatGHS(subtotal)}\n\nDelivery/Pickup: \nLocation: \nMy name: `
    : `Hello ${site.shortName}, I'd like to order some materials:\n\n`;

  return (
    <div>
      <h3 className="font-display text-xl font-extrabold text-white">Order materials</h3>
      <p className="mt-1 text-sm text-mist-400">
        Order in our shop with prices in GHS, or send your list on WhatsApp.
        {lines.length > 0 && ` Your cart (${lines.length} item${lines.length === 1 ? "" : "s"}) is added to the message.`}
      </p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <Link href="/shop" className="btn btn-primary">
          <CartIcon className="h-5 w-5" /> Go to the shop
        </Link>
        <a href={waLink(message)} target="_blank" rel="noopener noreferrer" className="btn btn-wa">
          <WhatsAppIcon className="h-5 w-5" /> Order on WhatsApp
        </a>
      </div>
    </div>
  );
}
