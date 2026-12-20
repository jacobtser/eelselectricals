import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { LogoutButton } from "@/components/LogoutButton";
import { TestAlertButton } from "@/components/TestAlertButton";
import { requireAdmin } from "@/lib/auth";
import { getLaunchReadiness, type ReadinessStatus } from "@/lib/readiness";

export const metadata: Metadata = {
  title: "Launch readiness",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const navClass =
  "rounded-lg border border-white/10 px-3.5 py-2 text-sm font-medium text-mist-100 transition-colors hover:border-volt-400/50";

const statusStyles: Record<ReadinessStatus, { label: string; className: string }> = {
  ready: {
    label: "Ready",
    className: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30",
  },
  action: {
    label: "Action needed",
    className: "bg-amber-500/15 text-amber-300 ring-amber-400/30",
  },
  optional: {
    label: "Optional",
    className: "bg-sky-500/15 text-sky-300 ring-sky-400/30",
  },
};

const externalDashboards = [
  {
    label: "Paystack dashboard",
    href: "https://dashboard.paystack.com",
    note: "live/test secret keys, webhook URL, and payment activation.",
  },
  {
    label: "Google Search Console",
    href: "https://search.google.com/search-console",
    note: "verify the current domain and submit the sitemap.",
  },
  {
    label: "Bing Webmaster Tools",
    href: "https://www.bing.com/webmasters",
    note: "verify the current domain and submit the sitemap.",
  },
  {
    label: "Google Business Profile",
    href: "https://business.google.com",
    note: "make sure the website link points to the current domain.",
  },
];

export default async function AdminReadinessPage() {
  const session = await requireAdmin();
  const data = await getLaunchReadiness();

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Logo />
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="hidden text-sm text-mist-400 sm:inline">
            Signed in as <span className="text-mist-200">{session.user}</span>
          </span>
          <Link href="/admin" className={navClass}>
            Service requests
          </Link>
          <Link href="/admin/orders" className={navClass}>
            Shop orders
          </Link>
          <Link href="/admin/knowledge" className={navClass}>
            AI learning
          </Link>
          <Link href="/admin/photos" className={navClass}>
            Product photos
          </Link>
          <LogoutButton />
        </div>
      </div>

      <div className="mt-8">
        <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
          Launch readiness
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-mist-400">
          A live checklist of the website&apos;s payment, alert and storage integrations. It
          only shows whether each service is configured — secret values never appear here.
        </p>
      </div>

      <div
        className={`mt-6 rounded-2xl border p-5 ${
          data.action === 0
            ? "border-emerald-400/25 bg-emerald-500/10"
            : "border-amber-400/25 bg-amber-500/10"
        }`}
      >
        <p className="font-display text-lg font-extrabold text-white">
          {data.action === 0
            ? "All launch-critical checks are ready"
            : `${data.action} launch-critical ${data.action === 1 ? "check needs" : "checks need"} attention`}
        </p>
        <p className="mt-1 text-sm text-mist-300">
          {data.ready} ready · {data.action} to fix · {data.optional} optional. Add or update
          keys in Vercel → Project Settings → Environment Variables, then redeploy. Never paste
          secret keys into chat, email or code.
        </p>
        <div className="mt-4 grid gap-2 text-xs text-mist-400 sm:grid-cols-2">
          <div>
            Site URL: <code className="break-all font-mono text-mist-200">{data.siteUrl}</code>
          </div>
          <div>
            Paystack webhook:{" "}
            <code className="break-all font-mono text-mist-200">{data.webhookUrl}</code>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <TestAlertButton />
      </div>

      <ul className="mt-6 space-y-3">
        {data.checks.map((check) => {
          const badge = statusStyles[check.status];
          return (
            <li
              key={check.id}
              className="rounded-2xl border border-white/10 bg-ink-900/60 p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-white">{check.title}</h2>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ring-1 ${badge.className}`}
                >
                  {badge.label}
                </span>
              </div>
              <p className="mt-2 break-words text-sm leading-relaxed text-mist-300">
                {check.summary}
              </p>
              {check.action && (
                <p className="mt-2 break-words text-sm leading-relaxed text-mist-400">
                  {check.action}
                </p>
              )}
              {check.env && check.env.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {check.env.map((key) => (
                    <code
                      key={key}
                      className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[11px] text-mist-200"
                    >
                      {key}
                    </code>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <section className="mt-8 rounded-2xl border border-white/10 bg-ink-900/40 p-5 sm:p-6">
        <h2 className="font-display text-lg font-extrabold text-white">
          External dashboards to update
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-mist-400">
          Server-to-server webhooks do not follow domain redirects. Whenever the site URL
          changes, update these services too.
        </p>
        <ul className="mt-4 space-y-2.5 text-sm text-mist-300">
          {externalDashboards.map((item) => (
            <li key={item.href} className="flex flex-wrap gap-x-2 gap-y-0.5">
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-accent-300 hover:underline"
              >
                {item.label}
              </a>
              <span className="text-mist-400">— {item.note}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
