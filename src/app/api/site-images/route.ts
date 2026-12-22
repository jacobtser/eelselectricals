import { NextResponse } from "next/server";
import { getSiteImages } from "@/lib/site-images";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public business image slots (logo and social share picture). */
export async function GET() {
  try {
    const images = await getSiteImages();
    return NextResponse.json({ images }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[site-images] public read failed", err);
    return NextResponse.json(
      { images: { logo: null, share: null } },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
}
