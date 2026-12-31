import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { CacheTags, expireCache } from "@/lib/public-cache";
import { audit, sessionWith } from "@/lib/auth";
import { isSameOrigin } from "@/lib/security";
import { deleteSiteImage, isSiteImageKey, setSiteImage } from "@/lib/site-images";
import { normalizeImageUrl } from "@/lib/image-url";
import { savePhoto } from "@/lib/uploads";

export const runtime = "nodejs";
export const maxDuration = 60;

async function guard(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, message: "Forbidden." }, { status: 403 });
  }
  const session = await sessionWith("products", "edit");
  if (!session) {
    return NextResponse.json({ ok: false, message: "Unauthorized." }, { status: 401 });
  }
  return session;
}

function bad(message: string, status = 422) {
  return NextResponse.json({ ok: false, message }, { status });
}

/** Re-render every page with the new header/footer logo. */
function notifySiteImages() {
  expireCache(CacheTags.siteImages);
  revalidatePath("/", "layout");
}

/**
 * Upload or replace a managed business image (logo, share image).
 * Accepts an uploaded `file` or a pasted `url` — uploading still works as before.
 */
export async function POST(req: Request) {
  const session = await guard(req);
  if (session instanceof NextResponse) return session;

  const type = req.headers.get("content-type") ?? "";
  let key: unknown = null;
  let file: File | null = null;
  let rawUrl: unknown = null;

  if (type.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    if (!form) return bad("Invalid upload.");
    key = form.get("key");
    const upload = form.get("file");
    if (upload instanceof File && upload.size > 0) file = upload;
    rawUrl = form.get("url");
  } else {
    const body = (await req.json().catch(() => null)) as { key?: unknown; url?: unknown } | null;
    if (!body || typeof body !== "object") return bad("Invalid request.");
    key = body.key;
    rawUrl = body.url;
  }

  if (!isSiteImageKey(key)) return bad("Unknown picture slot.");

  let url: string;
  if (file) {
    const saved = await savePhoto(file);
    if (!saved.ok) return bad(saved.message);
    url = saved.url;
  } else {
    const link = normalizeImageUrl(rawUrl);
    if (!link.ok) return bad(link.message);
    url = link.url;
  }

  const record = await setSiteImage(key, url, session.name);
  notifySiteImages();
  await audit(
    { id: session.id, name: session.name },
    "Changed site picture",
    `${key === "logo" ? "Business logo" : "Social share picture"}${file ? "" : " (image link)"}`,
  );
  return NextResponse.json({ ok: true, key, url: record.url, image: record });
}

/** Remove the custom picture and go back to the built-in default. */
export async function DELETE(req: Request) {
  const session = await guard(req);
  if (session instanceof NextResponse) return session;

  const key = new URL(req.url).searchParams.get("key");
  if (!isSiteImageKey(key)) return bad("Unknown picture slot.");
  const done = await deleteSiteImage(key);
  notifySiteImages();
  await audit(
    { id: session.id, name: session.name },
    "Reset site picture",
    key === "logo" ? "Business logo" : "Social share picture",
  );
  return NextResponse.json({ ok: true, removed: done });
}
