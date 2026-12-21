"use client";

import { useSyncExternalStore } from "react";
import clsx from "clsx";
import { openStatus } from "@/lib/contact";

/* Re-check the opening hours once a minute while the page is open. */
function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(id);
}

let cachedMinute = -1;
let cachedValue: ReturnType<typeof openStatus> | null = null;
function getSnapshot() {
  const minute = Math.floor(Date.now() / 60_000);
  if (minute !== cachedMinute || !cachedValue) {
    cachedMinute = minute;
    cachedValue = openStatus(new Date());
  }
  return cachedValue;
}

/** The page is prerendered, so the server shows a neutral line until the
 *  browser works out the current Ghana time. */
function getServerSnapshot() {
  return null;
}

export function OpenStatusBadge({ className }: { className?: string }) {
  const status = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  if (!status) {
    return (
      <p className={clsx("pill bg-white/5 text-mist-300 ring-1 ring-white/10", className)}>
        Mon–Fri 7 AM – 7 PM · Sat 8 AM – 6 PM
      </p>
    );
  }

  return (
    <div className={clsx("flex flex-wrap items-center gap-x-3 gap-y-1", className)} role="status">
      <span
        className={clsx(
          "pill ring-1",
          status.open
            ? "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30"
            : "bg-amber-500/15 text-amber-300 ring-amber-400/30",
        )}
      >
        <span
          aria-hidden
          className={clsx(
            "h-2 w-2 rounded-full",
            status.open ? "bg-emerald-400" : "bg-amber-400",
          )}
        />
        {status.label}
      </span>
      <span className="text-sm text-mist-400">{status.detail}</span>
    </div>
  );
}
