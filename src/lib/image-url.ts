/* Validate and normalise an image address pasted into the team portal.
 * Accepts full http(s) links and site-relative paths (e.g. /logo.jpg or
 * /api/uploads/...). Uploading a file remains a separate option everywhere. */

export const MAX_IMAGE_URL_LENGTH = 8000;

export type ImageUrlResult =
  | { ok: true; url: string }
  | { ok: false; message: string };

export function normalizeImageUrl(value: unknown): ImageUrlResult {
  if (typeof value !== "string") {
    return { ok: false, message: "Paste an image link first." };
  }
  const raw = value.trim();
  if (!raw) {
    return { ok: false, message: "Paste an image link first." };
  }
  if (raw.length > MAX_IMAGE_URL_LENGTH) {
    return { ok: false, message: "That image link is too long. Try a shorter direct image link." };
  }
  if (/[\s<>"']/.test(raw)) {
    return { ok: false, message: "That image link contains characters that are not allowed." };
  }

  if (raw.startsWith("/") && !raw.startsWith("//")) {
    return { ok: true, url: raw };
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return {
      ok: false,
      message: "Enter a full image link starting with https:// (or a /path on this site).",
    };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, message: "Image links must start with https:// or http://." };
  }
  if (!parsed.hostname) {
    return { ok: false, message: "That image link is missing a website address." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, message: "Remove the username and password from the image link." };
  }
  return { ok: true, url: parsed.toString() };
}
