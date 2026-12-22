"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ProductArt } from "@/components/shop/ProductArt";
import { formatGHS, stockLabel, type ProductArt as ArtKind, type StockStatus } from "@/lib/products";

export type ItemRow = {
  slug: string;
  sku: string;
  name: string;
  brand: string;
  category: string;
  unit: string;
  stock: StockStatus;
  keySpec: string;
  description: string;
  price: number | null;
  published: boolean;
  imageUrl: string | null;
  art: ArtKind;
};

type CategoryOption = { id: string; label: string };

const STOCK_OPTIONS: StockStatus[] = ["in", "low", "request", "out"];

type FormState = {
  name: string;
  brand: string;
  category: string;
  unit: string;
  stock: StockStatus;
  price: string;
  keySpec: string;
  description: string;
  published: boolean;
};

const EMPTY_FORM: FormState = {
  name: "",
  brand: "",
  category: "accessories",
  unit: "piece",
  stock: "in",
  price: "",
  keySpec: "",
  description: "",
  published: true,
};

const inputClass =
  "w-full rounded-lg border border-white/10 bg-ink-950/70 px-3 py-2.5 text-sm text-white placeholder:text-mist-500 focus:border-volt-400/70 focus:outline-none";

function rowToForm(row: ItemRow): FormState {
  return {
    name: row.name,
    brand: row.brand,
    category: row.category,
    unit: row.unit,
    stock: row.stock,
    price: row.price === null ? "" : String(row.price),
    keySpec: row.keySpec,
    description: row.description,
    published: row.published,
  };
}

async function readJson<T>(res: Response): Promise<T & { message?: string }> {
  return ((await res.json().catch(() => ({}))) ?? {}) as T & { message?: string };
}

export function ItemsManager({
  initialRows,
  categories,
  persistent,
}: {
  initialRows: ItemRow[];
  categories: CategoryOption[];
  persistent: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<ItemRow[]>(initialRows);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [file, setFile] = useState<File | null>(null);
  const [imageLink, setImageLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function createItem(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (form.name.trim().length < 2) {
      setMessage({ tone: "bad", text: "Enter an item name." });
      return;
    }
    setBusy(true);
    try {
      const body = new FormData();
      body.append("name", form.name);
      body.append("brand", form.brand);
      body.append("category", form.category);
      body.append("unit", form.unit);
      body.append("stock", form.stock);
      body.append("price", form.price);
      body.append("keySpec", form.keySpec);
      body.append("description", form.description);
      body.append("published", String(form.published));
      if (file) body.append("file", file);
      if (imageLink.trim()) body.append("imageUrl", imageLink.trim());

      const res = await fetch("/api/admin/items", { method: "POST", body });
      const data = await readJson<{ ok?: boolean; item?: ItemRow; warning?: string }>(res);
      if (!res.ok || !data.ok || !data.item) {
        setMessage({ tone: "bad", text: data.message ?? "Couldn't add the item. Try again." });
        return;
      }
      setRows((prev) => [data.item as ItemRow, ...prev]);
      setForm(EMPTY_FORM);
      setFile(null);
      setImageLink("");
      if (fileRef.current) fileRef.current.value = "";
      setMessage({
        tone: data.warning ? "bad" : "ok",
        text: data.warning ?? `${data.item.name} was added to the shop.`,
      });
      router.refresh();
    } catch {
      setMessage({ tone: "bad", text: "Network error. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  function updateRow(item: ItemRow) {
    setRows((prev) => prev.map((r) => (r.slug === item.slug ? item : r)));
    router.refresh();
  }

  return (
    <div className="mt-8 space-y-8">
      {!persistent && (
        <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100">
          DATABASE_URL is not set, so new items will be saved locally only.
        </div>
      )}

      {message && (
        <p
          role="status"
          className={clsx(
            "rounded-xl px-4 py-3 text-sm",
            message.tone === "ok" ? "bg-emerald-500/10 text-emerald-200" : "bg-amber-500/10 text-amber-100",
          )}
        >
          {message.text}
        </p>
      )}

      <section className="rounded-2xl border border-white/10 bg-ink-900/60 p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold text-white">Add a new item</h2>
        <p className="mt-1 text-sm text-mist-400">
          Add a good or service item to the shop with its picture and price. It appears in the shop straight away.
        </p>

        <form onSubmit={createItem} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-mist-400">
              Item name *
            </span>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. 3-bedroom house wiring pack"
              maxLength={120}
              required
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-mist-400">Brand</span>
            <input
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              placeholder="EELS"
              maxLength={80}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-mist-400">Category</span>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className={inputClass}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-mist-400">
              Price (GH₵)
            </span>
            <input
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              inputMode="decimal"
              placeholder="Leave blank for price on request"
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-mist-400">Unit</span>
            <input
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              placeholder="piece, pack, set"
              maxLength={40}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-mist-400">Stock</span>
            <select
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value as StockStatus })}
              className={inputClass}
            >
              {STOCK_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {stockLabel[s]}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-mist-400">
              Short detail
            </span>
            <input
              value={form.keySpec}
              onChange={(e) => setForm({ ...form, keySpec: e.target.value })}
              placeholder="e.g. 18-way board, 2.5mm cable, sockets"
              maxLength={200}
              className={inputClass}
            />
          </label>

          <label className="block sm:col-span-2 lg:col-span-3">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-mist-400">
              Description
            </span>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
              maxLength={2000}
              placeholder="What is included, sizes, condition, warranty…"
              className={inputClass}
            />
          </label>

          <label className="block sm:col-span-2 lg:col-span-1">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-mist-400">
              Picture upload
            </span>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-mist-300 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-white/15"
            />
          </label>

          <label className="block sm:col-span-2 lg:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-mist-400">
              Or paste a picture link
            </span>
            <input
              value={imageLink}
              onChange={(e) => setImageLink(e.target.value)}
              placeholder="https://example.com/item.jpg"
              inputMode="url"
              className={inputClass}
            />
            <span className="mt-1 block text-xs text-mist-500">
              Upload a file or paste a direct link — either one works. If both are filled, the uploaded file is used.
            </span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2 lg:col-span-3">
            <label className="inline-flex items-center gap-2 text-sm text-mist-200">
              <input
                type="checkbox"
                checked={form.published}
                onChange={(e) => setForm({ ...form, published: e.target.checked })}
                className="h-4 w-4 accent-volt-400"
              />
              Show in the shop
            </label>
            <button type="submit" disabled={busy} className="btn btn-md btn-primary disabled:opacity-50">
              {busy ? "Adding…" : "Add item"}
            </button>
          </div>
        </form>
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Items you added ({rows.length})</h2>
            <p className="mt-1 text-sm text-mist-400">
              Change details, photos, prices or visibility here. You can also change prices for every shop item on the{" "}
              <a href="/admin/stock" className="font-semibold text-accent-300 hover:underline">
                Stock and prices
              </a>{" "}
              page.
            </p>
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="mt-5 rounded-2xl border border-dashed border-white/15 bg-ink-900/40 p-8 text-center text-sm text-mist-400">
            No custom items yet. Add your first item above.
          </p>
        ) : (
          <div className="mt-5 space-y-4">
            {rows.map((row) => (
              <ItemCard
                key={row.slug}
                row={row}
                categories={categories}
                onUpdate={updateRow}
                onDelete={(slug) => {
                  setRows((prev) => prev.filter((r) => r.slug !== slug));
                  router.refresh();
                }}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function ItemCard({
  row,
  categories,
  onUpdate,
  onDelete,
}: {
  row: ItemRow;
  categories: CategoryOption[];
  onUpdate: (item: ItemRow) => void;
  onDelete: (slug: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<FormState>(() => rowToForm(row));
  const [busy, setBusy] = useState<"save" | "photo" | "photo-link" | "remove-photo" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState("");
  const photoRef = useRef<HTMLInputElement>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy("save");
    try {
      const res = await fetch("/api/admin/items", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: row.slug,
          name: form.name,
          brand: form.brand,
          category: form.category,
          unit: form.unit,
          stock: form.stock,
          price: form.price,
          keySpec: form.keySpec,
          description: form.description,
          published: form.published,
        }),
      });
      const data = await readJson<{ ok?: boolean; item?: ItemRow }>(res);
      if (!res.ok || !data.ok || !data.item) {
        setError(data.message ?? "Couldn't save changes.");
        return;
      }
      onUpdate(data.item);
      setEditing(false);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function uploadPhoto(file: File) {
    setError(null);
    setBusy("photo");
    try {
      const body = new FormData();
      body.append("slug", row.slug);
      body.append("file", file);
      const res = await fetch("/api/admin/product-images", { method: "POST", body });
      const data = await readJson<{ ok?: boolean; image?: { url: string } }>(res);
      if (!res.ok || !data.ok || !data.image) {
        setError(data.message ?? "Upload failed.");
        return;
      }
      onUpdate({ ...row, imageUrl: data.image.url });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(null);
      if (photoRef.current) photoRef.current.value = "";
    }
  }

  async function usePhotoLink(e: FormEvent) {
    e.preventDefault();
    const value = link.trim();
    if (!value) {
      setError("Paste an image link first.");
      return;
    }
    setError(null);
    setBusy("photo-link");
    try {
      const res = await fetch("/api/admin/product-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: row.slug, url: value }),
      });
      const data = await readJson<{ ok?: boolean; image?: { url: string } }>(res);
      if (!res.ok || !data.ok || !data.image) {
        setError(data.message ?? "Could not use that image link.");
        return;
      }
      onUpdate({ ...row, imageUrl: data.image.url });
      setLinkOpen(false);
      setLink("");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function removePhoto() {
    if (!window.confirm(`Remove the picture from "${row.name}"?`)) return;
    setError(null);
    setBusy("remove-photo");
    try {
      const res = await fetch(`/api/admin/product-images?slug=${encodeURIComponent(row.slug)}`, {
        method: "DELETE",
      });
      const data = await readJson<{ ok?: boolean }>(res);
      if (!res.ok || !data.ok) {
        setError(data.message ?? "Could not remove the picture.");
        return;
      }
      onUpdate({ ...row, imageUrl: null });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function deleteItem() {
    if (!window.confirm(`Delete "${row.name}" from the shop? This cannot be undone.`)) return;
    setError(null);
    setBusy("delete");
    try {
      const res = await fetch(`/api/admin/items?slug=${encodeURIComponent(row.slug)}`, { method: "DELETE" });
      const data = await readJson<{ ok?: boolean }>(res);
      if (!res.ok || !data.ok) {
        setError(data.message ?? "Could not delete the item.");
        return;
      }
      onDelete(row.slug);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <article className="rounded-2xl border border-white/10 bg-ink-900/60 p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl border border-white/10 bg-ink-950 sm:w-44">
          {row.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- admin preview of uploaded product photo
            <img src={row.imageUrl} alt={row.name} className="h-full w-full object-cover" />
          ) : (
            <div className="h-full w-full p-4 opacity-70">
              <ProductArt art={row.art} />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-display text-base font-bold text-white">{row.name}</h3>
              <p className="mt-1 text-sm text-mist-400">
                {row.brand} · <span className="font-mono text-xs">{row.sku}</span> · {row.category}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-white/5 px-2.5 py-1 font-semibold text-mist-200 ring-1 ring-white/10">
                  {row.price !== null && row.price > 0 ? formatGHS(row.price) : "Price on request"}
                </span>
                <span className="rounded-full bg-white/5 px-2.5 py-1 font-semibold text-mist-200 ring-1 ring-white/10">
                  {stockLabel[row.stock]}
                </span>
                <span
                  className={clsx(
                    "rounded-full px-2.5 py-1 font-semibold ring-1",
                    row.published
                      ? "bg-emerald-500/10 text-emerald-200 ring-emerald-400/20"
                      : "bg-white/5 text-mist-400 ring-white/10",
                  )}
                >
                  {row.published ? "In shop" : "Hidden"}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setForm(rowToForm(row));
                  setEditing((v) => !v);
                  setError(null);
                }}
                className="btn btn-sm btn-secondary"
              >
                {editing ? "Close" : "Edit"}
              </button>
              <a
                href={`/shop/${row.slug}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm btn-secondary"
              >
                View in shop
              </a>
              <button
                type="button"
                disabled={busy !== null}
                onClick={deleteItem}
                className="rounded-lg px-3 py-2 text-xs font-semibold text-red-300 ring-1 ring-red-400/20 hover:bg-red-500/10 disabled:opacity-50"
              >
                {busy === "delete" ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>

          {row.keySpec && <p className="mt-2 text-sm text-mist-300">{row.keySpec}</p>}
          {row.description && <p className="mt-1 line-clamp-2 text-sm text-mist-400">{row.description}</p>}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              ref={photoRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadPhoto(f);
              }}
            />
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => photoRef.current?.click()}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-mist-200 ring-1 ring-white/15 hover:ring-volt-400/50 disabled:opacity-50"
            >
              {busy === "photo" ? "Uploading…" : row.imageUrl ? "Replace picture (upload)" : "Upload picture"}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => {
                setLinkOpen((v) => !v);
                setError(null);
              }}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-mist-200 ring-1 ring-white/15 hover:ring-volt-400/50 disabled:opacity-50"
            >
              {linkOpen ? "Close link" : row.imageUrl ? "Replace with link" : "Use picture link"}
            </button>
            {row.imageUrl && (
              <button
                type="button"
                disabled={busy !== null}
                onClick={removePhoto}
                className="rounded-lg px-3 py-1.5 text-xs text-mist-400 hover:text-red-300 disabled:opacity-50"
              >
                {busy === "remove-photo" ? "Removing…" : "Remove picture"}
              </button>
            )}
          </div>

          {linkOpen && (
            <form onSubmit={usePhotoLink} className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://example.com/picture.jpg"
                inputMode="url"
                disabled={busy !== null}
                className={inputClass}
              />
              <button
                type="submit"
                disabled={busy !== null || !link.trim()}
                className="btn btn-sm btn-primary shrink-0 disabled:opacity-50"
              >
                {busy === "photo-link" ? "Saving…" : "Use this link"}
              </button>
            </form>
          )}

          {error && <p className="mt-2 text-xs text-red-300">{error}</p>}

          {editing && (
            <form onSubmit={save} className="mt-4 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-mist-400">Name</span>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-mist-400">Brand</span>
                <input
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-mist-400">
                  Price (GH₵)
                </span>
                <input
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  inputMode="decimal"
                  placeholder="Blank = price on request"
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-mist-400">Category</span>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className={inputClass}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-mist-400">Unit</span>
                <input
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-mist-400">Stock</span>
                <select
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value as StockStatus })}
                  className={inputClass}
                >
                  {STOCK_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {stockLabel[s]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-mist-400">
                  Short detail
                </span>
                <input
                  value={form.keySpec}
                  onChange={(e) => setForm({ ...form, keySpec: e.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-mist-400">
                  Description
                </span>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={3}
                  className={inputClass}
                />
              </label>
              <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-sm text-mist-200">
                  <input
                    type="checkbox"
                    checked={form.published}
                    onChange={(e) => setForm({ ...form, published: e.target.checked })}
                    className="h-4 w-4 accent-volt-400"
                  />
                  Show in the shop
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="btn btn-sm btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={busy !== null} className="btn btn-sm btn-primary disabled:opacity-50">
                    {busy === "save" ? "Saving…" : "Save changes"}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </article>
  );
}
