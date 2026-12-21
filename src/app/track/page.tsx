import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { TrackForm } from "@/components/contact/TrackForm";
import { ArrowRightIcon } from "@/components/Icons";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Track your request",
  description:
    "Check the progress of your EELS quote, booking or enquiry with your reference number and phone number.",
  alternates: { canonical: "/track" },
};

export default async function TrackPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string | string[] }>;
}) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.ref) ? sp.ref[0] : sp.ref;
  const initialRef = (raw ?? "").slice(0, 40);

  return (
    <>
      <PageHero
        eyebrow="Track"
        title="Track your request"
        lede="Enter the reference number we gave you and the phone number you used. You'll see which of our six stages your request is at."
      />
      <section className="shell section">
        <div className="card card-p6 sm:card-p8 max-w-3xl">
          <TrackForm initialRef={initialRef} />
        </div>
        <p className="mt-6 text-sm text-mist-400">
          Lost your reference? Call {site.phones[0].label} or{" "}
          <Link href="/contact" className="link-accent">
            contact us <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </p>
      </section>
    </>
  );
}
