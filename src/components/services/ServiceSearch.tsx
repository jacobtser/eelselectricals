"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { searchServices } from "@/lib/services";
import { SearchIcon } from "@/components/Icons";

/** "What do you need?" search on the services hub (blueprint step 1). */
export function ServiceSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const hits = useMemo(() => searchServices(q), [q]);

  return (
    <div className="relative max-w-2xl">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (hits[0]) router.push(hits[0].href);
          else if (q.trim()) router.push(`/book?type=quote&details=${encodeURIComponent(q.trim())}`);
        }}
        className="flex gap-2"
      >
        <label htmlFor="svc-search" className="sr-only">
          What do you need?
        </label>
        <input
          id="svc-search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="What do you need? e.g. DB board upgrade"
          autoComplete="off"
          role="combobox"
          aria-expanded={open && hits.length > 0}
          aria-controls="svc-search-list"
          className="w-full rounded-xl border border-white/15 bg-ink-900/80 px-4 py-3.5 text-base text-white placeholder:text-mist-500 focus:border-volt-400/70 focus:outline-none"
        />
        <button type="submit" className="btn btn-primary shrink-0">
          <SearchIcon className="h-4 w-4" /> Search
        </button>
      </form>
      {open && q.trim().length > 1 && (
        <ul id="svc-search-list" role="listbox" className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-xl border border-white/10 bg-ink-900 shadow-2xl">
          {hits.map((h) => (
            <li key={`${h.kind}-${h.id}`} role="option" aria-selected={false}>
              <Link href={h.href} className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-white hover:bg-white/5">
                {h.title}
                <span className="text-xs text-mist-400">{h.kind === "job" ? "Book this job" : "Service"}</span>
              </Link>
            </li>
          ))}
          <li>
            <Link href={`/book?type=quote&details=${encodeURIComponent(q.trim())}`} className="block px-4 py-3 text-sm text-accent-300 hover:bg-white/5">
              Not listed? Describe it and get a quote
            </Link>
          </li>
        </ul>
      )}
    </div>
  );
}
