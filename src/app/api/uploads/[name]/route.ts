import { NextResponse } from "next/server";
import { loadStoredUpload } from "@/lib/uploads";

export const runtime = "nodejs";

/** Serves photos stored in Postgres or on local disk by the upload backend. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const upload = await loadStoredUpload(name);
  if (!upload) {
    return new NextResponse("Not found", { status: 404 });
  }

  return new NextResponse(new Uint8Array(upload.data), {
    headers: {
      "Content-Type": upload.mime,
      "Content-Length": String(upload.data.length),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
