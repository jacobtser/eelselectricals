import type { Metadata } from "next";
import Link from "next/link";
import { getJobByHandoverCode } from "@/lib/jobs";
import { getSubmission } from "@/lib/db";
import { getServiceGroup, site } from "@/lib/site";
import { CheckIcon } from "@/components/Icons";

export const metadata: Metadata = { title: "Check a handover pack", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Public check behind the QR code on every handover pack. It confirms the
 * pack is genuine and shows only the job type, area, date and certificate
 * number: never the customer's name, phone or address.
 */
export default async function VerifyPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const job = await getJobByHandoverCode(code);
  const sub = job ? await getSubmission(job.submissionId) : null;

  return (
    <section className="shell section">
      <div className="card mx-auto max-w-xl">
        {job && sub && job.handover.issuedAt ? (
          <>
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-300">
              <CheckIcon className="h-6 w-6" strokeWidth={2.4} />
            </span>
            <h1 className="mt-4 font-display text-2xl font-extrabold text-white">Genuine EELS handover pack</h1>
            <dl className="mt-5 space-y-2 text-sm">
              {[
                ["Code", job.handover.code],
                ["Work", sub.service || getServiceGroup(sub.serviceCategory)?.title || "Electrical work"],
                ["Area", sub.city || "Greater Accra"],
                ["Issued", new Date(job.handover.issuedAt).toLocaleDateString("en-GB", { timeZone: "Africa/Accra", day: "numeric", month: "long", year: "numeric" })],
                ["Circuits tested", String(job.tests.length)],
                ["Technician cert no.", job.technician.certNo || "On file with EELS"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-white/5 pb-2">
                  <dt className="text-mist-400">{k}</dt>
                  <dd className="text-right font-semibold text-white">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 text-xs text-mist-400">
              For privacy, the customer&apos;s details are not shown here. To confirm anything else, call {site.phones[0].label}.
            </p>
          </>
        ) : (
          <>
            <h1 className="font-display text-2xl font-extrabold text-white">We could not find that pack</h1>
            <p className="mt-3 text-mist-300">
              Check the code printed under the QR code. If it still does not match, the document may not be genuine.
              Call us on {site.phones[0].label} and we will check it for you.
            </p>
            <Link href="/contact" className="btn btn-primary mt-6">
              Contact us
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
