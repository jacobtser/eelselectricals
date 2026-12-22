import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { getSql } from "./db";
import { ACCEPTED_IMAGE_TYPES, MAX_UPLOAD_BYTES } from "./upload-limits";

/* -------------------------------------------------------------------------- */
/* Photo uploads                                                              */
/*                                                                            */
/* Three backends, chosen automatically:                                      */
/*   1. Cloudinary (when CLOUDINARY_CLOUD_NAME + CLOUDINARY_UPLOAD_PRESET)     */
/*   2. Postgres   (when DATABASE_URL is set, e.g. on Vercel)                  */
/*   3. Local disk (zero-config fallback, served via /api/uploads/<file>)      */
/*                                                                            */
/* This replaces the old client code that POSTed straight to a hardcoded      */
/* "demo" Cloudinary cloud and silently swallowed every error.                 */
/* -------------------------------------------------------------------------- */

const UPLOAD_DIR = path.join(process.cwd(), ".data", "uploads");

declare global {
  var __eelsUploadsTableReady: boolean | undefined;
}

async function ensureUploadsTable(sql: NonNullable<Awaited<ReturnType<typeof getSql>>>) {
  if (globalThis.__eelsUploadsTableReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS uploads (
      name text PRIMARY KEY,
      data bytea NOT NULL,
      mime text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `;
  globalThis.__eelsUploadsTableReady = true;
}

const EXT_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  heic: "image/heic",
  heif: "image/heif",
  webm: "audio/webm",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  wav: "audio/wav",
};

/** Filenames are always `<uuid>.<ext>` — never trust the client-supplied name. */
const SAFE_NAME = /^[a-f0-9-]{36}\.(?:jpg|jpeg|png|webp|gif|avif|heic|heif|webm|ogg|m4a|mp3|wav)$/i;

export type UploadSuccess = { ok: true; name: string; url: string };
export type UploadFailure = { ok: false; name: string; message: string };
export type UploadOutcome = UploadSuccess | UploadFailure;

export function isUploadSuccess(o: UploadOutcome): o is UploadSuccess {
  return o.ok;
}

export function cloudinaryConfig(): { cloud: string; preset: string } | null {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const preset = process.env.CLOUDINARY_UPLOAD_PRESET?.trim();
  return cloud && preset ? { cloud, preset } : null;
}

function fail(name: string, message: string): UploadFailure {
  return { ok: false, name, message };
}

async function uploadToCloudinary(
  file: File,
  cloud: string,
  preset: string,
  resource: "image" | "video" = "image",
): Promise<string | null> {
  const body = new FormData();
  body.append("file", file);
  body.append("upload_preset", preset);
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/${resource}/upload`,
    { method: "POST", body },
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { secure_url?: unknown };
  return typeof data.secure_url === "string" ? data.secure_url : null;
}

/** Identifies an image by its magic bytes; returns the stored extension or null. */
function sniffImageExt(b: Buffer): string | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  const ascii = (start: number, end: number) => b.toString("latin1", start, end);
  if (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a") return "gif";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (ascii(4, 8) === "ftyp") {
    const brand = ascii(8, 12);
    if (brand === "avif" || brand === "avis") return "avif";
    if (["heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(brand)) return "heic";
  }
  return null;
}

async function storeUpload(buffer: Buffer, ext: string): Promise<string | null> {
  const filename = `${crypto.randomUUID()}.${ext}`;

  try {
    const sql = await getSql();
    if (sql) {
      await ensureUploadsTable(sql);
      await sql`
        INSERT INTO uploads (name, data, mime)
        VALUES (${filename}, ${buffer}, ${EXT_MIME[ext] ?? "application/octet-stream"})
      `;
      return `/api/uploads/${filename}`;
    }
  } catch (err) {
    console.error("[uploads] database storage failed", err);
  }

  try {
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    await fs.writeFile(path.join(UPLOAD_DIR, filename), buffer);
    return `/api/uploads/${filename}`;
  } catch {
    return null;
  }
}

/** Reads a stored upload, checking Postgres first and then local disk. */
export async function loadStoredUpload(name: string): Promise<{ data: Buffer; mime: string } | null> {
  if (!SAFE_NAME.test(name)) return null;

  try {
    const sql = await getSql();
    if (sql) {
      await ensureUploadsTable(sql);
      const rows = await sql`SELECT data, mime FROM uploads WHERE name = ${name} LIMIT 1`;
      const row = rows[0] as { data?: unknown; mime?: unknown } | undefined;
      if (row?.data) {
        const raw = row.data;
        const data = Buffer.isBuffer(raw)
          ? raw
          : raw instanceof Uint8Array
            ? Buffer.from(raw)
            : raw instanceof ArrayBuffer
              ? Buffer.from(new Uint8Array(raw))
              : null;
        if (data) return { data, mime: String(row.mime ?? mimeForUpload(name)) };
      }
    }
  } catch (err) {
    console.error("[uploads] database read failed", err);
  }

  const filePath = resolveUploadPath(name);
  if (!filePath) return null;
  try {
    const data = await fs.readFile(filePath);
    return { data, mime: mimeForUpload(name) };
  } catch {
    return null;
  }
}

/** Validates and stores a single uploaded photo. */
export async function savePhoto(file: File): Promise<UploadOutcome> {
  const label = file.name || "photo";

  if (!file || file.size === 0) {
    return fail(label, "That file is empty.");
  }

  const type = (file.type || "").toLowerCase();
  if (type && !ACCEPTED_IMAGE_TYPES.includes(type)) {
    return fail(label, `"${label}" isn't a supported image — use JPG, PNG, WebP, GIF, AVIF or HEIC.`);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    const mb = Math.round(MAX_UPLOAD_BYTES / (1024 * 1024));
    return fail(label, `"${label}" is larger than ${mb} MB.`);
  }

  // Trust the bytes, not the client-declared type or filename.
  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = sniffImageExt(buffer);
  if (!ext) {
    return fail(label, `"${label}" isn't a supported image — use JPG, PNG, WebP, GIF, AVIF or HEIC.`);
  }

  const cloud = cloudinaryConfig();
  if (cloud) {
    try {
      const url = await uploadToCloudinary(file, cloud.cloud, cloud.preset);
      if (url) return { ok: true, name: label, url };
      return fail(label, `Cloudinary rejected "${label}". Check CLOUDINARY_UPLOAD_PRESET.`);
    } catch {
      return fail(label, `Couldn't reach Cloudinary while uploading "${label}".`);
    }
  }

  const stored = await storeUpload(buffer, ext);
  if (!stored) {
    return fail(
      label,
      "Photo storage isn't available right now. Please try again, or send photos over WhatsApp.",
    );
  }

  return { ok: true, name: label, url: stored };
}

/** Voice notes up to about two minutes (booking flow, blueprint step 3). */
export const MAX_VOICE_BYTES = 4 * 1024 * 1024;

/** Identifies an audio recording by its magic bytes. */
function sniffAudioExt(b: Buffer): string | null {
  if (b.length < 12) return null;
  const ascii = (start: number, end: number) => b.toString("latin1", start, end);
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "webm";
  if (ascii(0, 4) === "OggS") return "ogg";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE") return "wav";
  if (ascii(4, 8) === "ftyp") return "m4a";
  if (ascii(0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return "mp3";
  return null;
}

/** Validates and stores one voice note. Cloudinary keeps audio as "video". */
export async function saveVoiceNote(file: File): Promise<UploadOutcome> {
  const label = file.name || "voice note";
  if (!file || file.size === 0) return fail(label, "The recording is empty.");
  if (file.size > MAX_VOICE_BYTES) return fail(label, "The voice note is too long. Keep it under two minutes.");
  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = sniffAudioExt(buffer);
  if (!ext) return fail(label, "That recording format isn't supported. Type the details instead.");

  const cloud = cloudinaryConfig();
  if (cloud) {
    try {
      const url = await uploadToCloudinary(file, cloud.cloud, cloud.preset, "video");
      if (url) return { ok: true, name: label, url };
      return fail(label, "The voice note couldn't be stored. Type the details instead.");
    } catch {
      return fail(label, "Couldn't reach the file store. Type the details instead.");
    }
  }
  const stored = await storeUpload(buffer, ext);
  if (!stored) return fail(label, "Voice notes can't be stored on this host yet. Type the details instead.");
  return { ok: true, name: label, url: stored };
}

/** Resolves a stored filename to an absolute path, or null if it's unsafe. */
export function resolveUploadPath(name: string): string | null {
  if (!SAFE_NAME.test(name)) return null;
  return path.join(UPLOAD_DIR, name);
}

export function mimeForUpload(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return EXT_MIME[ext] ?? "application/octet-stream";
}
