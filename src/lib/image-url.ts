/* Validate and normalise an image address pasted into the team portal.
 * Accepts full http(s) links and site-relative paths (e.g. /logo.jpg or
 * /api/uploads/...). Uploading a file remains a separate option everywhere. */

export const MAX_IMAGE_URL_LENGTH = 8000;
export const MAX_DATA_IMAGE_URL_LENGTH = 3_500_000; // ~2.5 MB image as data URL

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

  // Allow pasted data image URLs (e.g. data:image/webp;base64,...).
  if (raw.toLowerCase().startsWith("data:image/")) {
    if (/[\s<>"']/.test(raw)) {
      // Some sources wrap base64; remove harmless whitespace and revalidate.
      const compact = raw.replace(/\s+/g, "");
      if (/[\s<>"']/.test(compact) || compact.length > MAX_DATA_IMAGE_URL_LENGTH) {
        return { ok: false, message: "That image data link is not valid." };
      }
      if (!/^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+$/i.test(compact)) {
        return { ok: false, message: "That image data link is not a supported image format." };
      }
      return { ok: true, url: compact };
    }
    if (raw.length > MAX_DATA_IMAGE_URL_LENGTH) {
      return {
        ok: false,
        message: "That image data is too large. Upload the image file instead.",
      };
    }
    if (!/^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+$/i.test(raw)) {
      return { ok: false, message: "That image data link is not a supported image format." };
    }
    return { ok: true, url: raw };
  }

  if (/[\s<>"']/.test(raw)) {
    return { ok: false, message: "That image link contains characters that are not allowed." };
  }

  if (raw.length > MAX_IMAGE_URL_LENGTH) {
    return { ok: false, message: "That image link is too long. Try a shorter direct image link." };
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
