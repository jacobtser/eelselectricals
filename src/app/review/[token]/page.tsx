import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { ReviewForm } from "@/components/reviews/ReviewForm";
import { getByToken, ratingAspects, reviewServices } from "@/lib/reviews";
import { googleReviewUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Rate your experience",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const review = await getByToken(token);
  const service = review ? reviewServices.find((s) => s.id === review.service)?.label : null;
  // Shop orders have no visit, so "arrived on time" becomes delivery.
  const aspects = ratingAspects.map((a) =>
    review?.kind === "order" && a.id === "onTime" ? { id: a.id, label: "Delivered on time" } : { id: a.id, label: a.label },
  );

  return (
    <>
      <PageHero eyebrow="Your review" title="How did we do?" lede={service ? `About your ${service.toLowerCase()} ${review?.kind === "order" ? "" : "job "}with EELS.` : "Thank you for choosing EELS."} />
      <section className="shell section">
        <div className="card card-p6 sm:card-p8 max-w-2xl">
          {!review ? (
            <p className="text-mist-300">
              This review link isn&apos;t valid. If you copied it from a message, check that the whole link was copied, or{" "}
              <Link href="/contact" className="link-accent">
                contact us
              </Link>
              .
            </p>
          ) : review.status !== "requested" ? (
            <p className="text-mist-300">
              This review has already been sent. Thank you! You can read it with the others on our{" "}
              <Link href="/reviews" className="link-accent">
                reviews page
              </Link>
              .
            </p>
          ) : (
            <ReviewForm token={token} aspects={aspects} firstName="" googleReviewUrl={googleReviewUrl()} />
          )}
        </div>
      </section>
    </>
  );
}
