import type { Metadata } from "next";
import Link from "next/link";
import { Calculators } from "@/components/shop/Calculators";

export const metadata: Metadata = {
  title: "Electrical Sizing Calculators",
  description:
    "Quick estimates for cable and breaker size, battery backup time, solar system size and inverter size, from EELS Electrical in Ghana.",
  alternates: { canonical: "/calculators" },
};

export default function CalculatorsPage() {
  return (
    <div className="shell py-10 sm:py-14">
      <nav aria-label="Breadcrumb" className="text-sm text-mist-400">
        <Link href="/shop" className="hover:text-accent-300">
          Shop
        </Link>{" "}
        › <span className="text-mist-200">Calculators</span>
      </nav>
      <h1 className="page-title mt-3">Sizing calculators</h1>
      <p className="lead mt-3 max-w-2xl">
        Quick estimates to help you choose cable, breakers, batteries, solar panels and inverters.
      </p>
      <p className="mt-3 max-w-2xl rounded-xl border border-white/10 bg-ink-900/60 px-4 py-3 text-sm text-mist-300">
        These are estimates only. Cable routes, heat, grouping and local rules change the answer, so
        have a qualified electrician confirm before you buy or install.{" "}
        <Link href="/contact?reason=quote" className="link-accent">
          Ask us to check your numbers
        </Link>
        .
      </p>
      <div className="mt-8">
        <Calculators />
      </div>
    </div>
  );
}
