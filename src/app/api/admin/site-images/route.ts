import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { audit, sessionWith } from "@/lib/auth";
import { isSameOrigin } from "@/lib/security";
import { deleteSiteImage, isSiteImageKey, setSiteImage } from "@/lib/site-images";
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
  revalidatePath("/", "layout");
}

/** Upload or replace a managed business image (logo, share image). */
export async function POST(req: Request) {
  const session = await guard(req);
  if (session instanceof NextResponse) return session;

  const form = await req.formData().catch(() => null);
  if (!form) return bad("Invalid upload.");
  const key = form.get("key");
  if (!isSiteImageKey(key)) return bad("Unknown picture slot.");
  const file = form.get("file");
  if (!(file instanceof File)) return bad("Choose a photo to upload.");

  const saved = await savePhoto(file);
  if (!saved.ok) return bad(saved.message);

  const record = await setSiteImage(key, saved.url, session.name);
  notifySiteImages();
  await audit(
    { id: session.id, name: session.name },
    "Changed site picture",
    key === "logo" ? "Business logo" : "Social share picture",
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
