"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { notifySiteImagesChanged } from "@/components/SiteImages";

type Slot = "logo" | "share";
type Images = Record<Slot, string | null>;

const SLOTS: {
  key: Slot;
  title: string;
  description: string;
  fallback: string;
  preview: string;
}[] = [
  {
    key: "logo",
    title: "Business logo",
    description:
      "Shown in the header, footer and team portal. A square or icon-style image with a transparent background (PNG or WebP) looks best.",
    fallback: "/eels-mark.png",
    preview: "h-16 w-auto max-w-[200px] object-contain",
  },
  {
    key: "share",
    title: "Social share picture",
    description:
      "Shown when the website link is shared on WhatsApp, Facebook and other apps. A wide image (around 1200 × 630) works best.",
    fallback: "/logo.jpg",
    preview: "aspect-[1.91/1] w-full max-w-xs object-cover",
  },
];

export function SiteImageManager({ initial, persistent }: { initial: Images; persistent: boolean }) {
  const router = useRouter();
  const [images, setImages] = useState<Images>(initial);
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);

  function update(key: Slot, url: string | null) {
    setImages((prev) => ({ ...prev, [key]: url }));
    notifySiteImagesChanged();
    router.refresh();
  }

  return (
    <div className="mt-8 space-y-5">
      {!persistent && (
        <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100">
          DATABASE_URL is not set, so site picture changes will be saved locally only.
        </div>
      )}

      {message && (
        <p
          role="status"
          className={
            message.tone === "ok"
              ? "rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
              : "rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-200"
          }
        >
          {message.text}
        </p>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        {SLOTS.map((slot) => (
          <SlotCard
            key={slot.key}
            slot={slot}
            url={images[slot.key]}
            onChange={(url, text) => {
              update(slot.key, url);
              setMessage(text ?? null);
            }}
            onError={(text) => setMessage({ tone: "bad", text })}
          />
        ))}
      </div>
    </div>
  );
}

function SlotCard({
  slot,
  url,
  onChange,
  onError,
}: {
  slot: (typeof SLOTS)[number];
  url: string | null;
  onChange: (url: string | null, message?: { tone: "ok"; text: string }) => void;
  onError: (text: string) => void;
}) {
  const [busy, setBusy] = useState<"upload" | "link" | "remove" | null>(null);
  const [link, setLink] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setBusy("upload");
    try {
      const body = new FormData();
      body.append("key", slot.key);
      body.append("file", file);
      const res = await fetch("/api/admin/site-images", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; message?: string };
      if (!res.ok || !data.ok || !data.url) {
        onError(data.message ?? "Upload failed. Please try again.");
        return;
      }
      onChange(data.url, { tone: "ok", text: `${slot.title} updated.` });
    } catch {
      onError("Network error. Please try again.");
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function applyLink(e: FormEvent) {
    e.preventDefault();
    const value = link.trim();
    if (!value) {
      onError("Paste an image link first.");
      return;
    }
    setBusy("link");
    try {
      const res = await fetch("/api/admin/site-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: slot.key, url: value }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; message?: string };
      if (!res.ok || !data.ok || !data.url) {
        onError(data.message ?? "Could not use that image link. Please try again.");
        return;
      }
      onChange(data.url, { tone: "ok", text: `${slot.title} updated from link.` });
      setLink("");
    } catch {
      onError("Network error. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!window.confirm(`Reset the ${slot.title.toLowerCase()} to the built-in default?`)) return;
    setBusy("remove");
    try {
      const res = await fetch(`/api/admin/site-images?key=${encodeURIComponent(slot.key)}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        onError(data.message ?? "Could not reset the picture.");
        return;
      }
      onChange(null, { tone: "ok", text: `${slot.title} reset to the default.` });
    } catch {
      onError("Network error. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-ink-900/60">
      <div className="grid min-h-48 place-items-center bg-ink-950 p-6">
        {slot.key === "share" ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin preview of uploaded or default image
          <img
            src={url ?? slot.fallback}
            alt={slot.title}
            className={`${slot.preview} rounded-lg border border-white/10`}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- admin preview of uploaded or default image
          <img src={url ?? slot.fallback} alt={slot.title} className={slot.preview} />
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-white">{slot.title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-mist-400">{slot.description}</p>
          <p className="mt-2 text-xs text-mist-500">
            {url ? "Using your own picture." : "Currently using the built-in default."}
          </p>
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
            }}
          />
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => fileRef.current?.click()}
            className="btn btn-sm btn-primary disabled:opacity-50"
          >
            {busy === "upload" ? "Uploading…" : url ? "Replace picture" : "Upload picture"}
          </button>
          {url && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={remove}
              className="rounded-lg px-2 text-xs text-mist-400 hover:text-red-300 disabled:opacity-50"
            >
              {busy === "remove" ? "Resetting…" : "Use default"}
            </button>
          )}
        </div>

        <form onSubmit={applyLink} className="flex flex-col gap-2 border-t border-white/10 pt-3">
          <label
            htmlFor={`site-image-link-${slot.key}`}
            className="text-xs font-semibold uppercase tracking-wider text-mist-400"
          >
            Or paste an image link
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id={`site-image-link-${slot.key}`}
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://example.com/picture.jpg"
              inputMode="url"
              disabled={busy !== null}
              className="min-w-0 flex-1 rounded-lg border border-white/10 bg-ink-950/70 px-3 py-2 text-sm text-white placeholder:text-mist-500 focus:border-volt-400/70 focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={busy !== null || !link.trim()}
              className="btn btn-sm btn-secondary shrink-0 disabled:opacity-50"
            >
              {busy === "link" ? "Saving…" : "Use link"}
            </button>
          </div>
          <p className="text-xs text-mist-500">
            Paste a direct image link from the web. Uploading a file above still works as before.
          </p>
        </form>
      </div>
    </article>
  );
}
