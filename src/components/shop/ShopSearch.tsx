"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { SearchIcon } from "@/components/Icons";

type Suggestion = { kind: "product" | "department" | "brand"; label: string; href: string; detail: string };

const RECENT_KEY = "eels-recent-searches";

function readRecent(): string[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string").slice(0, 6) : [];
  } catch {
    return [];
  }
}

function saveRecent(q: string) {
  const text = q.trim();
  if (!text) return;
  try {
    const next = [text, ...readRecent().filter((x) => x.toLowerCase() !== text.toLowerCase())].slice(0, 6);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* storage blocked: recent searches are only a convenience */
  }
}

/**
 * The shop's main search box: department picker, suggestions while typing
 * (products, departments, brands), spelling tolerance on the server, and the
 * shopper's recent searches on this device.
 */
export function ShopSearch({
  departments,
  initialQuery = "",
  initialDept = "",
}: {
  departments: { id: string; short: string; label: string }[];
  initialQuery?: string;
  initialDept?: string;
}) {
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState(initialQuery);
  const [dept, setDept] = useState(initialDept);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [active, setActive] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/shop/suggest?q=${encodeURIComponent(text)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : { suggestions: [] }))
        .then((data: { suggestions: Suggestion[] }) => {
          setItems(data.suggestions ?? []);
          setActive(-1);
        })
        .catch(() => {});
    }, 150);
    return () => {
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, [q]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const showRecent = q.trim().length < 2;
  const options: Suggestion[] = showRecent
    ? recent.map((r) => ({ kind: "product" as const, label: r, href: "", detail: "Recent search" }))
    : items;

  function go(text: string) {
    saveRecent(text);
    setOpen(false);
    const params = new URLSearchParams();
    if (text.trim()) params.set("q", text.trim());
    if (dept) params.set("dept", dept);
    const s = params.toString();
    router.push(s ? `/shop?${s}` : "/shop");
  }

  function choose(option: Suggestion) {
    if (!option.href) {
      setQ(option.label);
      go(option.label);
      return;
    }
    saveRecent(q);
    setOpen(false);
    router.push(option.href);
  }

  return (
    <div ref={boxRef} className="relative" id="shop-search">
      <form
        role="search"
        action="/shop"
        onSubmit={(e) => {
          e.preventDefault();
          if (active >= 0 && options[active]) choose(options[active]);
          else go(q);
        }}
        className="flex overflow-hidden rounded-xl border border-white/15 bg-ink-950/80 focus-within:border-buy"
      >
        <label className="sr-only" htmlFor="shop-search-dept">
          Department
        </label>
        <select
          id="shop-search-dept"
          name="dept"
          value={dept}
          onChange={(e) => setDept(e.target.value)}
          className="hidden max-w-[11rem] shrink-0 border-r border-white/10 bg-ink-900 px-3 text-sm text-mist-200 focus:outline-none sm:block"
        >
          <option value="">All</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-mist-400" />
          <input
            id="shop-search-input"
            type="search"
            name="q"
            value={q}
            autoComplete="off"
            enterKeyHint="search"
            placeholder="Search breakers, cable, solar, 20A MCB…"
            aria-label="Search products"
            role="combobox"
            aria-expanded={open && options.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            onFocus={() => {
              setRecent(readRecent());
              setOpen(true);
            }}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
              if (e.target.value.trim().length < 2) setItems([]);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setOpen(true);
                setActive((i) => Math.min(options.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((i) => Math.max(-1, i - 1));
              } else if (e.key === "Escape") {
                setOpen(false);
              }
            }}
            className="h-12 w-full bg-transparent pl-10 pr-3 text-base text-white placeholder:text-mist-500 focus:outline-none sm:text-sm"
          />
        </div>
        <button
          type="submit"
          className="shrink-0 bg-buy px-5 text-sm font-bold text-on-buy hover:bg-buy-hover"
        >
          Search
        </button>
      </form>

      {open && options.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-label={showRecent ? "Recent searches" : "Suggestions"}
          className="absolute inset-x-0 top-full z-50 mt-2 max-h-96 overflow-y-auto rounded-xl border border-white/10 bg-ink-900 p-1.5 shadow-2xl"
        >
          {showRecent && (
            <li className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-mist-500" role="presentation">
              Recent searches
            </li>
          )}
          {options.map((o, i) => (
            <li
              key={`${o.kind}-${o.href}-${o.label}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(o);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm ${
                i === active ? "bg-white/10" : ""
              }`}
            >
              <span className="min-w-0 truncate text-white">
                {o.kind !== "product" && (
                  <span className="mr-2 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-mist-300">
                    {o.kind === "department" ? "Department" : "Brand"}
                  </span>
                )}
                {o.label}
              </span>
              <span className="shrink-0 text-xs text-mist-400">{o.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
