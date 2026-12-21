import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: `How ${site.name} uses the details you send us.`,
  alternates: { canonical: "/privacy" },
};

/*
 * Plain-language privacy notice for the contact forms, booking form and shop.
 * Keep it honest about what the site actually stores (see src/lib/db.ts and
 * the services listed in .env.example). The owner should review the wording.
 */
export default function PrivacyPage() {
  return (
    <>
      <PageHero
        eyebrow="Privacy"
        title="How we use your details"
        lede="We use your details only to respond to your request, do the work you asked for and deliver your order."
      />
      <section className="shell section">
        <div className="max-w-3xl space-y-8 leading-relaxed text-mist-300">
          <Block title="What we keep">
            When you send a request, book a visit or place an order we keep your name, phone number,
            email (if you give one), area or address, the details you write and any photos you
            attach. For shop orders we also keep the items, the total and the payment reference.
          </Block>
          <Block title="Why we keep it">
            To reply to you, prepare a quote, schedule and carry out the work, deliver orders, and
            let you track your request with its reference number. We do not sell your details or
            use them for advertising.
          </Block>
          <Block title="Who else handles it">
            Online payments are processed by Paystack, so card and Mobile Money details are entered
            on Paystack&apos;s page and never reach this website. Emails, text messages and photo
            storage may be handled by service providers that work for us. Messages you send on
            WhatsApp are handled by WhatsApp.
          </Block>
          <Block title="Who can see it">
            Only EELS staff who need it for your request or order.
          </Block>
          <Block title="Your choices">
            You can ask us to show, correct or delete the details we hold about you. Contact us on{" "}
            {site.phones[0].label}
            {site.email ? ` or ${site.email}` : ""}. Ghana&apos;s Data Protection Act, 2012 (Act 843)
            applies.
          </Block>
        </div>
      </section>
    </>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="font-display text-xl font-bold text-white">{title}</h2>
      <p className="mt-2">{children}</p>
    </div>
  );
}
