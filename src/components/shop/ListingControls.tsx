"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

/** Filters fold away behind a button on phones and always show on laptops. */
export function FilterPanel({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border border-white/10 bg-ink-900/60 lg:border-0 lg:bg-transparent">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex h-12 w-full items-center justify-between px-4 font-semibold text-white lg:hidden"
      >
        Filters
        <span className="text-xs text-mist-400">{open ? "Hide" : "Show"}</span>
      </button>
      <div className={open ? "block" : "hidden lg:block"}>{children}</div>
    </div>
  );
}

export function SortSelect({
  value,
  options,
  hrefs,
}: {
  value: string;
  options: { id: string; label: string }[];
  hrefs: Record<string, string>;
}) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm text-mist-400">
      Sort by
      <select
        value={value}
        onChange={(e) => router.push(hrefs[e.target.value] ?? "/shop", { scroll: false })}
        className="h-11 rounded-lg border border-white/10 bg-ink-950/70 px-3 text-sm text-white focus:border-volt-400/60 focus:outline-none"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
