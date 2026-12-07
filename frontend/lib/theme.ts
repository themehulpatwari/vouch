export type Theme = "light" | "dark";
const storageKey = "vouch.theme";

// The root layout runs this fixed script before the browser paints.
export const themeBootstrap = `try {
  if (localStorage.getItem("${storageKey}") === "dark") document.documentElement.dataset.theme = "dark";
} catch {}`;

export function applyTheme(theme: Theme, cache = true) {
  document.documentElement.dataset.theme = theme;
  if (!cache) return;
  try {
    localStorage.setItem(storageKey, theme);
  } catch {
    // Storage can be unavailable in private browsing.
  }
}
