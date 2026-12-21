import { NextResponse } from "next/server";
import { suggest } from "@/lib/shop/catalog";

/** Search-box suggestions: products, departments and brands. Read-only. */
export function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 80);
  return NextResponse.json(
    { suggestions: suggest(q) },
    { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } },
  );
}
