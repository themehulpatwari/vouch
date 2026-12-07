"use client";

import { createContext, use, useEffect, useRef, useState, type ReactNode } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import { applyTheme, type Theme } from "@/lib/theme";

const settingsPath = "/api/profiles/me/settings";
type Settings = { theme: Theme };
type AppearanceState = {
  theme: Theme;
  busy: boolean;
  error: string;
  toggle: () => void;
  retryLoad?: () => void;
};

const ThemeContext = createContext<AppearanceState | null>(null);

export function useTheme() {
  const state = use(ThemeContext);
  if (!state) throw new Error("useTheme requires a ThemeProvider");
  return state;
}

// Mounted after authentication and keyed by account. The browser cache is only
// a first-paint hint; the profile supplies the initial saved preference.
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  const [status, setStatus] = useState<"loading" | "ready" | "saving" | "loadError">("loading");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const active = useRef(false);

  useEffect(() => {
    active.current = true;
    const controller = new AbortController();
    apiFetch<Settings>(settingsPath, { signal: controller.signal }).then(({ theme }) => {
      if (controller.signal.aborted) return;
      applyTheme(theme);
      setTheme(theme);
      setStatus("ready");
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      setStatus("loadError");
      setError(cause instanceof ApiError && cause.status === 503
        ? cause.message : "Couldn’t load your appearance preference.");
    });
    return () => {
      active.current = false;
      controller.abort();
    };
  }, [attempt]);

  function retryLoad() {
    setStatus("loading");
    setError("");
    setAttempt((n) => n + 1);
  }

  async function toggle() {
    if (status !== "ready") return;
    const next = theme === "light" ? "dark" : "light";
    setStatus("saving");
    setError("");
    applyTheme(next, false);
    setTheme(next);
    try {
      const saved = await apiFetch<Settings>(settingsPath, {
        method: "PATCH", body: JSON.stringify({ theme: next }),
      });
      if (!active.current) return;
      applyTheme(saved.theme);
      setTheme(saved.theme);
    } catch {
      if (!active.current) return;
      applyTheme(theme);
      setTheme(theme);
      setError("Couldn’t save your appearance. Try again.");
    } finally {
      if (active.current) setStatus("ready");
    }
  }

  return <ThemeContext value={{
    theme, busy: status !== "ready", error, toggle,
    retryLoad: status === "loadError" ? retryLoad : undefined,
  }}>{children}</ThemeContext>;
}
