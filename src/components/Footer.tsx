import Link from "next/link";
import { Logo } from "./Logo";
import { InstallAppButton } from "./AppInstall";
import { site, serviceGroups, nav, solarEvWaLink } from "@/lib/site";
import { MailIcon, MapPinIcon, PhoneIcon, SunIcon, WhatsAppIcon } from "./Icons";

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="relative mt-24 border-t border-white/10 bg-ink-950">
      <div className="shell grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-4">
          <Logo />
          <p className="max-w-xs text-sm leading-relaxed text-mist-400">
            Safe, code-conscious residential, commercial and backup-power electrical work across{" "}
            {site.serviceArea}.
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href={`https://wa.me/${site.whatsapp}`}
              className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 text-mist-200 transition-colors hover:border-[#25D366]/60 hover:text-wa-accent"
              aria-label="Chat on WhatsApp"
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsAppIcon className="h-5 w-5" />
            </a>
            {site.email && (
            <a
              href={`mailto:${site.email}`}
              className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 text-mist-200 transition-colors hover:border-volt-400/60 hover:text-accent-300"
              aria-label="Email us"
            >
              <MailIcon className="h-5 w-5" />
            </a>
            )}
            <a
              href={site.whatsappChannel.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm text-mist-200 transition-colors hover:border-[#25D366]/60 hover:text-wa-accent"
              aria-label={`WhatsApp channel: ${site.whatsappChannel.name}`}
            >
              <WhatsAppIcon className="h-4 w-4" /> Channel
            </a>
            <a
              href={`tel:${site.phones[0].tel}`}
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm text-mist-200 transition-colors hover:border-volt-400/60 hover:text-accent-300"
            >
              <PhoneIcon className="h-4 w-4" /> {site.phones[0].label}
            </a>
          </div>
        </div>

        <nav aria-labelledby="footer-services">
          <h2
            id="footer-services"
            className="text-sm font-semibold uppercase tracking-wider text-white"
          >
            Services
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {serviceGroups.filter((g) => g.tier === "core").map((g) => (
              <li key={g.id}>
                <Link
                  href={`/services/${g.id}`}
                  className="text-mist-400 transition-colors hover:text-accent-300"
                >
                  {g.title}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/services/care-plans" className="text-mist-400 transition-colors hover:text-accent-300">
                Care plans
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-labelledby="footer-company">
          <h2
            id="footer-company"
            className="text-sm font-semibold uppercase tracking-wider text-white"
          >
            Company
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="text-mist-400 transition-colors hover:text-accent-300"
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/book"
                className="text-mist-400 transition-colors hover:text-accent-300"
              >
                Book a visit
              </Link>
            </li>
            <li>
              <Link
                href="/track"
                className="text-mist-400 transition-colors hover:text-accent-300"
              >
                Track a request
              </Link>
            </li>
            <li>
              <Link
                href="/reviews"
                className="text-mist-400 transition-colors hover:text-accent-300"
              >
                Customer reviews
              </Link>
            </li>
            <li>
              <Link
                href="/help"
                className="text-mist-400 transition-colors hover:text-accent-300"
              >
                Help centre
              </Link>
            </li>
            <li>
              <Link
                href="/payment"
                className="text-mist-400 transition-colors hover:text-accent-300"
              >
                Payment information
              </Link>
            </li>
            <li>
              <InstallAppButton className="font-semibold text-accent-300 transition-colors hover:text-accent-200" />
            </li>
          </ul>
        </nav>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
            Get in touch
          </h2>
          <ul className="mt-4 space-y-3 text-sm text-mist-400">
            <li className="flex gap-2.5">
              <PhoneIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />
              <span className="flex flex-col">
                {site.phones.map((p) => (
                  <a
                    key={p.tel}
                    href={`tel:${p.tel}`}
                    className="transition-colors hover:text-accent-300"
                  >
                    {p.label}
                  </a>
                ))}
                <a
                  href={`tel:${site.emergencyPhone.tel}`}
                  className="transition-colors hover:text-forge-accent-300"
                >
                  {site.emergencyPhone.label} — emergency
                </a>
              </span>
            </li>
            <li className="flex gap-2.5">
              <SunIcon className="mt-0.5 h-4 w-4 shrink-0 text-forge-accent-400" />
              <a
                href={solarEvWaLink(
                  "Hello EELS, I'd like to speak with your solar & EV specialist.",
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-forge-accent-300"
              >
                Solar &amp; EV: {site.solarEv.label}
              </a>
            </li>
            <li className="flex gap-2.5">
              <WhatsAppIcon className="mt-0.5 h-4 w-4 shrink-0 text-wa-accent" />
              <span className="flex flex-col">
                <a
                  href={site.whatsappChannel.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-wa-accent"
                >
                  Follow our WhatsApp channel
                </a>
                <span className="mt-0.5 text-xs leading-snug text-mist-500">
                  {site.whatsappChannel.name}
                </span>
              </span>
            </li>
            {site.email && (
              <li className="flex min-w-0 gap-2.5">
                <MailIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />
                <a
                  href={`mailto:${site.email}`}
                  className="break-all transition-colors hover:text-accent-300"
                >
                  {site.email}
                </a>
              </li>
            )}
            <li className="flex gap-2.5">
              <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />
              {site.location}
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/5">
        <div className="shell flex flex-col items-center justify-between gap-3 py-5 text-xs text-mist-500 sm:flex-row">
          <p>
            © {year} {site.name}. All rights reserved.
          </p>
          <p className="flex items-center gap-4">
            <Link href="/privacy" className="transition-colors hover:text-mist-300">
              Privacy
            </Link>
            <span>{site.domain}</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
