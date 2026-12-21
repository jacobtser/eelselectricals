"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Laptop sessions end after 8 hours without activity. While the person is
 * using the portal (typing, clicking, scrolling), this renews the session at
 * most every 10 minutes. If the session has ended, it goes back to sign-in.
 */
export function SessionKeepAlive() {
  const router = useRouter();
  useEffect(() => {
    let lastActivity = Date.now();
    let lastPing = Date.now();
    const mark = () => {
      lastActivity = Date.now();
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    const id = window.setInterval(async () => {
      if (lastActivity <= lastPing) return;
      lastPing = Date.now();
      try {
        const res = await fetch("/api/staff/heartbeat", { method: "POST" });
        if (res.status === 401) router.replace("/admin/login");
      } catch {
        /* offline — try again later */
      }
    }, 10 * 60_000);
    return () => {
      window.clearInterval(id);
      events.forEach((e) => window.removeEventListener(e, mark));
    };
  }, [router]);
  return null;
}
