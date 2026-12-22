"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type SiteImages = { logo: string | null; share: string | null };

const DEFAULTS: SiteImages = { logo: null, share: null };
const EVENT = "eels:site-images-changed";

const SiteImagesContext = createContext<SiteImages>(DEFAULTS);

/** Tell the header/footer logo to reload after an admin changes a site picture. */
export function notifySiteImagesChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}

export function SiteImagesProvider({
  children,
  initial = DEFAULTS,
}: {
  children: ReactNode;
  initial?: SiteImages;
}) {
  const [images, setImages] = useState<SiteImages>(initial);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetch("/api/site-images", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : { images: DEFAULTS }))
        .then((data: { images?: Partial<SiteImages> }) => {
          if (cancelled) return;
          setImages({
            logo: data.images?.logo ?? null,
            share: data.images?.share ?? null,
          });
        })
        .catch(() => {
          /* keep the built-in logo if offline */
        });
    };
    load();
    window.addEventListener(EVENT, load);
    return () => {
      cancelled = true;
      window.removeEventListener(EVENT, load);
    };
  }, []);

  return <SiteImagesContext.Provider value={images}>{children}</SiteImagesContext.Provider>;
}

export function useSiteImages(): SiteImages {
  return useContext(SiteImagesContext);
}
