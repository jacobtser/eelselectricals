import type { Metadata } from "next";
import { AdminBar } from "@/components/admin/AdminBar";
import { SiteImageManager } from "@/components/admin/SiteImageManager";
import { requirePermission } from "@/lib/auth";
import { isPersistent } from "@/lib/db";
import { getSiteImages } from "@/lib/site-images";

export const metadata: Metadata = {
  title: "Site pictures",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminSiteImagesPage() {
  const session = await requirePermission("products", "edit");
  const [images, persistent] = await Promise.all([getSiteImages({ fresh: true }), isPersistent()]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <AdminBar session={session} current="/admin/site-images" />

      <div className="mt-8">
        <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">Site pictures</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-mist-400">
          Manage the business logo and the picture shown when someone shares the website link. For shop goods, use{" "}
          <a href="/admin/photos" className="font-semibold text-accent-300 hover:underline">
            Product photos
          </a>{" "}
          or{" "}
          <a href="/admin/items" className="font-semibold text-accent-300 hover:underline">
            Add items
          </a>{" "}
          to add new goods with their own pictures and prices.
        </p>
      </div>

      <SiteImageManager initial={images} persistent={persistent} />
    </div>
  );
}
