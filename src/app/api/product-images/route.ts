import { NextResponse } from "next/server";
import { publicProductPhotos } from "@/lib/shop/inventory";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public map of product slug → photo URL, used by every product card. */
export async function GET() {
  try {
    const images = await publicProductPhotos();
    return NextResponse.json(
      { images },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[product-images] list failed", err);
    return NextResponse.json({ images: {} }, { headers: { "Cache-Control": "no-store" } });
  }
}
