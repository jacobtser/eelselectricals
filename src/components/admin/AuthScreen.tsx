import type { ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { InstallAppButton } from "@/components/AppInstall";
import { CheckIcon } from "@/components/Icons";
import { site } from "@/lib/site";

/**
 * Two-panel layout for every team-portal sign-in screen (blueprint step 2):
 * a calm brand panel on the left (hidden on phones) and one short form.
 */
export function AuthScreen({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden border-r border-white/10 bg-gradient-to-br from-ink-800 via-ink-900 to-ink-950 p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-grid opacity-60" aria-hidden />
        <div className="relative">
          <Logo />
          <p className="mt-2 text-sm font-semibold uppercase tracking-widest text-accent-300">Team Portal</p>
        </div>
        <div className="relative">
          <p className="font-display text-4xl font-extrabold leading-tight text-white">
            Run the shop.
            <br />
            Stay in control.
          </p>
          <ul className="mt-8 space-y-3 text-mist-300">
            {[
              "Orders, quotes and jobs in one place",
              "Works on phone, tablet and laptop",
              "Every action is recorded for safety",
            ].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <CheckIcon className="h-5 w-5 text-accent-400" /> {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm font-semibold text-mist-400">Authorised staff only</p>
      </aside>

      <div className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
            <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-accent-300">Team Portal</p>
          </div>
          <h1 className="font-display text-3xl font-extrabold text-white">{title}</h1>
          {subtitle && <p className="mt-2 text-mist-400">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          <div className="mt-10 space-y-2 border-t border-white/10 pt-6 text-sm text-mist-500">
            <InstallAppButton
              className="inline-flex items-center font-semibold text-accent-300 hover:underline"
              label="Install the EELS Team app"
            />
            {footer}
            <p>
              Activity on this portal is logged. Help:{" "}
              <a href={`tel:${site.phones[0].tel}`} className="text-mist-300 hover:text-accent-300">
                {site.phones[0].label}
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
