/**
 * Theme helpers shared by the root layout (pre-paint init script) and the
 * client-side toggle. The default is dark to match the original site; light is
 * used only when the visitor has chosen it or their system prefers light.
 */

export type Theme = "dark" | "light";

export const THEME_STORAGE_KEY = "eels-theme";
export const THEME_EVENT = "eels:themechange";

export const THEME_COLORS: Record<Theme, string> = {
  dark: "#040a14",
  light: "#f2f6fc",
};

/**
 * Runs before HTML paints so the saved/system theme is applied on first frame
 * (no flash of the wrong theme). Kept as a tiny inline string for <head>.
 */
export function themeInitScript(): string {
  const key = JSON.stringify(THEME_STORAGE_KEY);
  return (
    "(function(){" +
    'var t="dark";' +
    "try{" +
    "var s=localStorage.getItem(" +
    key +
    ");" +
    'if(s==="light"||s==="dark"){t=s}else if(window.matchMedia&&window.matchMedia("(prefers-color-scheme: light)").matches){t="light"}' +
    "}catch(e){}" +
    'document.documentElement.dataset.theme=t;' +
    "})();"
  );
}
