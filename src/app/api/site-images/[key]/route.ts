import { NextResponse } from "next/server";
import { getSiteImages, isSiteImageKey } from "@/lib/site-images";
import { loadStoredUpload } from "@/lib/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FALLBACK: Record<string, string> = {
  logo: "/eels-mark.png",
  share: "/logo.jpg",
};

function imageResponse(data: Buffer, mime: string) {
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": mime,
      "Content-Length": String(data.length),
      "Cache-Control": "no-store",
    },
  });
}

function parseDataImage(url: string): { data: Buffer; mime: string } | null {
  const match = url.match(/^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i);
  if (!match) return null;
  try {
    const data = Buffer.from(match[2].replace(/\s/g, ""), "base64");
    if (data.length === 0) return null;
    return { data, mime: match[1].toLowerCase() };
  } catch {
    return null;
  }
}

/**
 * Stable address for a managed business image, e.g. the social share picture.
 * Always answers with the image bytes so link-preview crawlers get a direct 200.
 */
export async function GET(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!isSiteImageKey(key)) {
    return new NextResponse("Not found", { status: 404 });
  }

  let url: string | null = null;
  try {
    url = (await getSiteImages())[key];
  } catch {
    /* fall through to the default */
  }
  const target = url ?? FALLBACK[key] ?? "/";

  if (target.startsWith("data:image/")) {
    const parsed = parseDataImage(target);
    if (parsed) return imageResponse(parsed.data, parsed.mime);
    return new NextResponse("Not found", { status: 404 });
  }

  if (target.startsWith("/api/uploads/")) {
    const upload = await loadStoredUpload(target.slice("/api/uploads/".length));
    if (upload) return imageResponse(upload.data, upload.mime);
    return new NextResponse("Not found", { status: 404 });
  }

  try {
    const upstream = await fetch(new URL(target, req.url), { cache: "no-store" });
    if (!upstream.ok) return new NextResponse("Not found", { status: 404 });
    const data = Buffer.from(await upstream.arrayBuffer());
    return imageResponse(data, upstream.headers.get("content-type") ?? "application/octet-stream");
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
