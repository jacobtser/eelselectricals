"use client";

import { useSyncExternalStore } from "react";
import clsx from "clsx";

/* One shared 30-second clock for every timer on the page. */
const listeners = new Set<() => void>();
let timer: number | undefined;
function subscribe(cb: () => void) {
  listeners.add(cb);
  if (timer === undefined) {
    timer = window.setInterval(() => listeners.forEach((l) => l()), 30_000);
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size && timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
}
const nowSnapshot = () => Math.floor(Date.now() / 30_000);
const serverSnapshot = () => 0;

/**
 * Time since a new request arrived. Amber from 20 minutes, red past the
 * 30-minute reply promise.
 */
export function ResponseTimer({ createdAt }: { createdAt: string }) {
  const tick = useSyncExternalStore(subscribe, nowSnapshot, serverSnapshot);
  if (!tick) return null;
  const minutes = Math.max(0, Math.floor((tick * 30_000 - Date.parse(createdAt)) / 60_000));
  const label =
    minutes < 60
      ? `${minutes} min waiting`
      : minutes < 60 * 24
        ? `${Math.floor(minutes / 60)} h ${minutes % 60} min waiting`
        : `${Math.floor(minutes / (60 * 24))} days waiting`;
  return (
    <span
      className={clsx(
        "mt-1 inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold",
        minutes >= 30
          ? "bg-red-500/15 text-red-300"
          : minutes >= 20
            ? "bg-amber-500/15 text-amber-300"
            : "bg-white/5 text-mist-400",
      )}
      title="Reply promise: 30 minutes"
    >
      {label}
    </span>
  );
}
