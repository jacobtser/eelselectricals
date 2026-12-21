import type { Metadata } from "next";
import { ShopChrome } from "@/components/shop/ShopChrome";
import { ShopHome } from "@/components/shop/ShopHome";
import { ShopListing } from "@/components/shop/ShopListing";
import { getDepartment, hasFilters, list, type ListingQuery } from "@/lib/shop/catalog";
import { paystackConfigured } from "@/lib/paystack";
import { liveCatalog } from "@/lib/shop/inventory";

type Search = Record<string, string | string[] | undefined>;

const one = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value);

function toQuery(params: Search): ListingQuery {
  const keys: (keyof ListingQuery)[] = [
    "q", "dept", "sub", "brand", "category", "collection", "stock", "priced", "min", "max", "sort", "page",
  ];
  return Object.fromEntries(keys.map((k) => [k, one(params[k])])) as ListingQuery;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Search>;
}): Promise<Metadata> {
  const params = await searchParams;
  const dept = getDepartment(one(params.dept));
  const filtered = Object.keys(params).length > 0;
  return {
    title: dept ? `${dept.label} · Shop` : "Shop Electrical Materials",
    description: dept
      ? `${dept.label} in Ghana: ${dept.blurb}. Prices in GHS, delivery across Greater Accra and nationwide.`
      : "Genuine electrical materials in Ghana — MCBs, RCCBs, cable, LED lighting, solar panels, inverters and batteries from Schneider, ABB, Legrand, MK and Chint. Prices in GHS, delivery across Greater Accra and nationwide.",
    alternates: { canonical: dept && !one(params.sub) ? `/shop?dept=${dept.id}` : "/shop" },
    // Search and filter combinations are for shoppers, not for search engines.
    robots: filtered && !(dept && Object.keys(params).length === 1) ? { index: false, follow: true } : undefined,
  };
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const live = await liveCatalog();
  const listing = list(toQuery(params), live);
  const front = !hasFilters(listing.query) && listing.query.page === 1;

  return (
    <>
      <ShopChrome q={listing.query.q} dept={listing.query.dept} />
      <div className="shell py-8 sm:py-10">
        {front ? (
          <>
            <ShopHome onlinePayments={paystackConfigured()} live={live} />
            <div className="mt-14">
              <ShopListing listing={listing} anchor="all-products" embedded />
            </div>
          </>
        ) : (
          <ShopListing listing={listing} anchor="all-products" />
        )}
      </div>
    </>
  );
}
