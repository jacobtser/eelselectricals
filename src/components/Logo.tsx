"use client";

import Link from "next/link";
import clsx from "clsx";
import { useSiteImages } from "@/components/SiteImages";

/**
 * The EELS emblem: the blue eel curl and amber lightning bolt extracted from
 * the approved logo (public/logo.jpg), or the business logo uploaded under
 * Team portal → Site pictures.
 */
export function LogoMark({ className }: { className?: string }) {
  const { logo } = useSiteImages();
  return (
    // eslint-disable-next-line @next/next/no-img-element -- logo can come from /api/uploads or Cloudinary
    <img
      src={logo ?? "/eels-mark.png"}
      alt=""
      width={338}
      height={421}
      loading="eager"
      className={clsx("max-w-[240px] object-contain", className)}
    />
  );
}

export function Logo({
  className,
  href = "/",
}: {
  className?: string;
  href?: string;
}) {
  const mark = (
    <span className="inline-flex items-center gap-2 sm:gap-2.5">
      <LogoMark className="h-10 w-auto shrink-0" />
      <span className="flex min-w-0 flex-col leading-none">
        <span className="font-display text-[1.15rem] font-extrabold tracking-tight text-white">
          EELS
        </span>
        <span className="mt-1 hidden text-[0.55rem] font-semibold uppercase leading-tight tracking-[0.08em] text-mist-300 xs:block">
          Electrical Service &amp; Power Solutions
        </span>
      </span>
    </span>
  );

  if (!href) return <span className={className}>{mark}</span>;
  return (
    <Link
      href={href}
      className={clsx("group rounded-lg", className)}
      aria-label="EELS Electrical Service & Power Solutions — home"
    >
      {mark}
    </Link>
  );
}
