"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";

export type StockRow = {
  sku: string;
  slug: string;
  name: string;
  category: string;
  cataloguePrice: number | null;
  onHand: number | null;
  held: number;
  available: number | null;
  buffer: number;
  lowLevel: number;
  price: number | null;
  published: boolean;
  stockStatus: "in" | "low" | "request" | "out" | null;
  updatedAt: string | null;
};

type Edit = Partial<Record<"onHand" | "buffer" | "lowLevel" | "price", string>> & {
  published?: boolean;
  stockStatus?: "in" | "low" | "request" | "out" | null;
};
type Filter = "all" | "uncounted" | "low" | "out" | "hidden";

const PAGE = 50;
const cell =
  "w-20 rounded-md border border-white/10 bg-ink-900/70 px-2 py-1.5 text-right text-sm text-white focus:border-volt-400/70 focus:outline-none disabled:opacity-50";

function toCsvValue(v: string | number | boolean | null): string {
  const s = v === null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Splits one CSV line, keeping quoted commas. */
function splitCsv(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

const headerAliases: Record<string, keyof Edit | "sku"> = {
  sku: "sku",
  on_hand: "onHand",
  onhand: "onHand",
  "on hand": "onHand",
  stock: "onHand",
  qty: "onHand",
  buffer: "buffer",
  low_level: "lowLevel",
  "low level": "lowLevel",
  lowlevel: "lowLevel",
  price: "price",
  published: "published",
  "in shop": "published",
  status: "stockStatus",
  stock_status: "stockStatus",
  "stock status": "stockStatus",
};

export function StockTable({ rows, canStock, canPrice }: { rows: StockRow[]; canStock: boolean; canPrice: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(0);
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [csv, setCsv] = useState("");

  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return rows.filter((r) => {
      if (words.length && !words.every((w) => `${r.name} ${r.sku} ${r.category}`.toLowerCase().includes(w))) return false;
      const status = r.stockStatus;
      switch (filter) {
        case "uncounted":
          return r.onHand === null;
        case "low":
          return (r.available !== null && r.available > 0 && r.available <= r.lowLevel) || (r.available === null && status === "low");
        case "out":
          return (r.available !== null && r.available <= 0) || (r.available === null && status === "out");
        case "hidden":
          return !r.published;
        default:
          return true;
      }
    });
  }, [rows, q, filter]);

  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const current = Math.min(page, pages - 1);
  const visible = shown.slice(current * PAGE, current * PAGE + PAGE);
  const changed = Object.keys(edits).length;

  function edit(sku: string, patch: Edit) {
    setEdits((prev) => ({ ...prev, [sku]: { ...prev[sku], ...patch } }));
    setMessage(null);
  }

  function valueOf(r: StockRow, key: "onHand" | "buffer" | "lowLevel" | "price"): string {
    const e = edits[r.sku]?.[key];
    if (e !== undefined) return e;
    const v = r[key];
    return v === null ? "" : String(v);
  }

  async function save(payload: Record<string, unknown>[]) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: payload }),
      });
      const data = (await res.json().catch(() => ({}))) as { saved?: number; errors?: string[]; error?: string };
      if (!res.ok) {
        setMessage({ tone: "bad", text: data.error ?? "Couldn't save. Try again." });
        return false;
      }
      const errs = data.errors ?? [];
      setMessage({
        tone: errs.length ? "bad" : "ok",
        text: `Saved ${data.saved ?? 0} item(s).${errs.length ? ` Not saved: ${errs.slice(0, 6).join("; ")}${errs.length > 6 ? " …" : ""}` : ""}`,
      });
      router.refresh();
      return true;
    } catch {
      setMessage({ tone: "bad", text: "Couldn't reach the server. Check the connection and try again." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveEdits() {
    const payload = Object.entries(edits).map(([sku, e]) => {
      const row: Record<string, unknown> = { sku };
      for (const k of ["onHand", "buffer", "lowLevel", "price"] as const) if (e[k] !== undefined) row[k] = e[k];
      if (e.published !== undefined) row.published = e.published;
      if (e.stockStatus !== undefined) row.stockStatus = e.stockStatus;
      return row;
    });
    if (await save(payload)) setEdits({});
  }

  async function importCsv() {
    const lines = csv.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) {
      setMessage({ tone: "bad", text: "Paste a header row (sku, on_hand, price …) and at least one item." });
      return;
    }
    const header = splitCsv(lines[0]).map((h) => headerAliases[h.toLowerCase()]);
    if (header[0] !== "sku") {
      setMessage({ tone: "bad", text: "The first column must be sku." });
      return;
    }
    const payload: Record<string, unknown>[] = [];
    for (const line of lines.slice(1)) {
      const cols = splitCsv(line);
      const row: Record<string, unknown> = {};
      header.forEach((key, i) => {
        if (!key || cols[i] === undefined) return;
        if (key === "published") {
          const v = cols[i].toLowerCase();
          if (["yes", "true", "1", "y"].includes(v)) row.published = true;
          else if (["no", "false", "0", "n"].includes(v)) row.published = false;
        } else if (key === "stockStatus") {
          const v = cols[i].toLowerCase().replace(/\s+/g, "_");
          const map: Record<string, string> = { in_stock: "in", in: "in", low: "low", low_stock: "low", out: "out", out_of_stock: "out", on_request: "request", request: "request" };
          if (map[v]) row.stockStatus = map[v];
        } else if (key === "sku") row.sku = cols[i];
        else if (cols[i] !== "") row[key] = cols[i];
      });
      if (row.sku) payload.push(row);
    }
    if (await save(payload)) {
      setCsv("");
      setCsvOpen(false);
    }
  }

  function exportCsv() {
    const head = ["sku", "name", "on_hand", "held", "available", "buffer", "low_level", "stock_status", "price", "catalogue_price", "published"];
    const body = rows.map((r) =>
      [r.sku, r.name, r.onHand, r.held, r.available, r.buffer, r.lowLevel, r.stockStatus, r.price, r.cataloguePrice, r.published ? "yes" : "no"]
        .map(toCsvValue)
        .join(","),
    );
    const blob = new Blob([[head.join(","), ...body].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `eels-stock-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "uncounted", label: "Not counted" },
    { id: "low", label: "Running low" },
    { id: "out", label: "Out of stock" },
    { id: "hidden", label: "Hidden from shop" },
  ];

  const statusOptions = [
    { value: "", label: "Auto / not set" },
    { value: "in", label: "In stock" },
    { value: "low", label: "Low stock" },
    { value: "request", label: "On request" },
    { value: "out", label: "Out of stock" },
  ] as const;

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(0);
          }}
          placeholder="Search name or SKU"
          aria-label="Search stock"
          className="w-full max-w-xs rounded-lg border border-white/10 bg-ink-900/70 px-3 py-2.5 text-sm text-white placeholder:text-mist-500 focus:border-volt-400/70 focus:outline-none"
        />
        <div className="flex flex-wrap gap-1.5">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setFilter(f.id);
                setPage(0);
              }}
              className={clsx(
                "rounded-full px-3 py-1.5 text-xs font-semibold ring-1",
                filter === f.id ? "bg-volt-400 text-ink-950 ring-volt-400" : "text-mist-300 ring-white/15 hover:text-white",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={exportCsv} className="rounded-lg px-3 py-2 text-sm font-semibold text-mist-200 ring-1 ring-white/15 hover:text-white">
            Download CSV
          </button>
          {(canStock || canPrice) && (
            <button type="button" onClick={() => setCsvOpen((v) => !v)} className="rounded-lg px-3 py-2 text-sm font-semibold text-mist-200 ring-1 ring-white/15 hover:text-white">
              Import CSV
            </button>
          )}
        </div>
      </div>

      {csvOpen && (
        <div className="mt-4 rounded-2xl border border-white/10 bg-ink-900/60 p-4">
          <p className="text-sm text-mist-300">
            Paste rows from a spreadsheet saved as CSV. The first column must be <b>sku</b>. Other columns you can use:
            on_hand, buffer, low_level, stock_status (in, low, request, out), price, published (yes or no). Blank cells are left as they are.
          </p>
          <textarea
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
            rows={6}
            placeholder={"sku,on_hand,price\nPF-MCB-SCH-20,24,95"}
            aria-label="CSV rows"
            className="mt-3 w-full rounded-lg border border-white/10 bg-ink-950/70 p-3 font-mono text-xs text-white focus:border-volt-400/70 focus:outline-none"
          />
          <div className="mt-2 flex items-center gap-3">
            <input
              type="file"
              accept=".csv,text/csv"
              aria-label="Choose a CSV file"
              className="text-xs text-mist-300"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setCsv(await f.text());
              }}
            />
            <button type="button" disabled={busy || !csv.trim()} onClick={importCsv} className="ml-auto rounded-lg bg-volt-400 px-4 py-2 text-sm font-bold text-ink-950 disabled:opacity-50">
              {busy ? "Importing…" : "Import"}
            </button>
          </div>
        </div>
      )}

      {message && (
        <p role="status" className={clsx("mt-4 rounded-lg px-3 py-2 text-sm", message.tone === "ok" ? "bg-emerald-500/10 text-emerald-200" : "bg-red-500/10 text-red-200")}>
          {message.text}
        </p>
      )}

      <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-ink-900/70 text-xs uppercase tracking-wider text-mist-400">
            <tr>
              <th className="px-3 py-2">Item</th>
              <th className="px-3 py-2 text-right">On hand</th>
              <th className="px-3 py-2 text-right">Held</th>
              <th className="px-3 py-2 text-right">Available</th>
              <th className="px-3 py-2 text-right">Buffer</th>
              <th className="px-3 py-2 text-right">Low at</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2 text-right">Price (GH₵)</th>
              <th className="px-3 py-2 text-center">In shop</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {visible.map((r) => {
              const dirty = Boolean(edits[r.sku]);
              const published = edits[r.sku]?.published ?? r.published;
              const stockStatus = edits[r.sku]?.stockStatus ?? r.stockStatus ?? "";
              return (
                <tr key={r.sku} className={clsx(dirty && "bg-volt-400/5")}>
                  <td className="max-w-xs px-3 py-2">
                    <a href={`/shop/${r.slug}`} target="_blank" rel="noreferrer" className="block truncate font-medium text-white hover:underline">
                      {r.name}
                    </a>
                    <span className="font-mono text-xs text-mist-500">{r.sku}</span>
                  </td>
                  {(["onHand"] as const).map((k) => (
                    <td key={k} className="px-3 py-2 text-right">
                      <input inputMode="numeric" aria-label={`On hand for ${r.name}`} disabled={!canStock} value={valueOf(r, k)} placeholder="–" onChange={(e) => edit(r.sku, { [k]: e.target.value })} className={cell} />
                    </td>
                  ))}
                  <td className="px-3 py-2 text-right text-mist-300">{r.held || "–"}</td>
                  <td
                    className={clsx(
                      "px-3 py-2 text-right font-semibold",
                      r.available === null ? "text-mist-500" : r.available <= 0 ? "text-red-300" : r.available <= r.lowLevel ? "text-amber-300" : "text-emerald-300",
                    )}
                  >
                    {r.available === null ? "Not counted" : r.available}
                  </td>
                  {(["buffer", "lowLevel"] as const).map((k) => (
                    <td key={k} className="px-3 py-2 text-right">
                      <input inputMode="numeric" aria-label={`${k === "buffer" ? "Buffer" : "Low level"} for ${r.name}`} disabled={!canStock} value={valueOf(r, k)} onChange={(e) => edit(r.sku, { [k]: e.target.value })} className={clsx(cell, "w-16")} />
                    </td>
                  ))}
                  <td className="px-3 py-2">
                    <select
                      aria-label={`Stock status for ${r.name}`}
                      disabled={!canStock}
                      value={stockStatus}
                      onChange={(e) => edit(r.sku, { stockStatus: (e.target.value || null) as Edit["stockStatus"] })}
                      className="w-36 rounded-md border border-white/10 bg-ink-900/70 px-2 py-1.5 text-sm text-white focus:border-volt-400/70 focus:outline-none disabled:opacity-50"
                    >
                      {statusOptions.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <input
                      inputMode="decimal"
                      aria-label={`Price for ${r.name}`}
                      disabled={!canPrice}
                      value={valueOf(r, "price")}
                      placeholder={r.cataloguePrice === null ? "On request" : String(r.cataloguePrice)}
                      onChange={(e) => edit(r.sku, { price: e.target.value })}
                      className={clsx(cell, "w-28")}
                    />
                  </td>
                  <td className="px-3 py-2 text-center">
                    <input
                      type="checkbox"
                      aria-label={`Show ${r.name} in the shop`}
                      disabled={!canPrice}
                      checked={published}
                      onChange={(e) => edit(r.sku, { published: e.target.checked })}
                      className="h-4 w-4 accent-volt-400"
                    />
                  </td>
                </tr>
              );
            })}
            {visible.length === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-8 text-center text-mist-400">
                  Nothing matches.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-mist-400">
        <span>
          {shown.length} item(s){pages > 1 ? `, page ${current + 1} of ${pages}` : ""}
        </span>
        {pages > 1 && (
          <span className="flex gap-2">
            <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)} className="rounded px-2 py-1 ring-1 ring-white/15 disabled:opacity-40">
              Previous
            </button>
            <button type="button" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} className="rounded px-2 py-1 ring-1 ring-white/15 disabled:opacity-40">
              Next
            </button>
          </span>
        )}
        {changed > 0 && (
          <span className="ml-auto flex items-center gap-3">
            <span>{changed} changed</span>
            <button type="button" onClick={() => setEdits({})} className="rounded-lg px-3 py-2 font-semibold text-mist-200 ring-1 ring-white/15">
              Undo
            </button>
            <button type="button" disabled={busy} onClick={saveEdits} className="rounded-lg bg-volt-400 px-4 py-2 font-bold text-ink-950 disabled:opacity-50">
              {busy ? "Saving…" : "Save changes"}
            </button>
          </span>
        )}
      </div>
    </div>
  );
}
