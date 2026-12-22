import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export const dynamic = "force-static";

/**
 * Separate installable app for the admin and staff portal. It opens straight
 * on the team login and stays in its own window, while the customer app keeps
 * opening the shop homepage.
 */
export function GET(): Response {
  const manifest: MetadataRoute.Manifest = {
    id: "/admin",
    name: `${site.shortName} Team Portal`,
    short_name: `${site.shortName} Team`,
    description:
      "Staff app for EELS Electrical Service & Power Solutions: requests, quotes, jobs, orders and team updates.",
    start_url: "/admin/login?source=app",
    scope: "/admin",
    display: "standalone",
    display_override: ["window-controls-overlay", "standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#040a14",
    theme_color: "#040a14",
    lang: "en-GH",
    dir: "ltr",
    categories: ["business", "productivity"],
    prefer_related_applications: false,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      {
        name: "Open team portal",
        short_name: "Portal",
        url: "/admin?source=app",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
