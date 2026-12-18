"use client";

import clsx from "clsx";
import { useEffect, useState } from "react";
import { MoonIcon, SunIcon } from "./Icons";
import {
  THEME_COLORS,
  THEME_EVENT,
  THEME_STORAGE_KEY,
  type Theme,
} from "@/lib/theme";

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function syncThemeColor(theme: Theme) {
  const color = THEME_COLORS[theme];
  document
    .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    .forEach((meta) => meta.setAttribute("content", color));
}

function writeTheme(theme: Theme, persist: boolean) {
  document.documentElement.dataset.theme = theme;
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      /* private mode / storage disabled */
    }
  }
  syncThemeColor(theme);
  window.dispatchEvent(new Event(THEME_EVENT));
}

function useTheme() {
  // Server and first client render both assume dark; the effect immediately
  // reads the theme the inline head script already applied to <html>.
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const sync = () => setTheme(currentTheme());
    sync();
    syncThemeColor(currentTheme());

    const media = window.matchMedia("(prefers-color-scheme: light)");
    const onSystemChange = (event: MediaQueryListEvent) => {
      let stored: string | null = null;
      try {
        stored = localStorage.getItem(THEME_STORAGE_KEY);
      } catch {
        /* ignore */
      }
      if (stored === "light" || stored === "dark") return;
      const next: Theme = event.matches ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      syncThemeColor(next);
      setTheme(next);
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      const next: Theme =
        event.newValue === "light" || event.newValue === "dark"
          ? event.newValue
          : media.matches
            ? "light"
            : "dark";
      document.documentElement.dataset.theme = next;
      syncThemeColor(next);
      setTheme(next);
    };

    window.addEventListener(THEME_EVENT, sync);
    window.addEventListener("storage", onStorage);
    media.addEventListener("change", onSystemChange);
    return () => {
      window.removeEventListener(THEME_EVENT, sync);
      window.removeEventListener("storage", onStorage);
      media.removeEventListener("change", onSystemChange);
    };
  }, []);

  const toggle = () => {
    // Read the DOM rather than the React state so rapid clicks always flip.
    writeTheme(currentTheme() === "dark" ? "light" : "dark", true);
  };
  return { theme, toggle };
}

export function ThemeToggle({
  variant = "icon",
  className,
}: {
  variant?: "icon" | "menu";
  className?: string;
}) {
  const { theme, toggle } = useTheme();
  const nextLabel = theme === "dark" ? "light" : "dark";
  const Icon = theme === "dark" ? SunIcon : MoonIcon;

  if (variant === "menu") {
    return (
      <button
        type="button"
        onClick={toggle}
        data-theme-toggle="menu"
        className={clsx(
          "flex w-full items-center gap-2 rounded-lg border border-white/10 px-3 py-2.5 text-left text-sm font-medium text-mist-100 transition-colors hover:border-volt-400/50 hover:bg-white/5 hover:text-white",
          className,
        )}
      >
        <Icon className="h-4 w-4 shrink-0" />
        Switch to {nextLabel} mode
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      data-theme-toggle="icon"
      aria-label={`Switch to ${nextLabel} mode`}
      title={`Switch to ${nextLabel} mode`}
      className={clsx(
        "grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 text-mist-200 transition-colors hover:border-volt-400/60 hover:text-white",
        className,
      )}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
