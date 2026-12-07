"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useTheme } from "./ThemeProvider";

export function AppearanceBar() {
  const { theme, busy, toggle, error, retryLoad } = useTheme();
  const dark = theme === "dark";
  const Icon = dark ? Moon : Sun;
  return (
    <section aria-label="Appearance" className="mb-4 border-b border-glass-border pb-4">
      <div className="flex items-center justify-between rounded-row border border-glass-border bg-glass-subtle px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-fg">Appearance</h2>
          <p className="text-xs text-muted">{dark ? "Dark" : "Light"}</p>
        </div>
        <Button variant="outline" size="icon" aria-label="Dark mode" aria-pressed={dark}
          disabled={busy} onClick={toggle}>
          <Icon aria-hidden />
        </Button>
      </div>
      {error && <p role="status" className="mt-2 text-sm text-danger">
        {error} {retryLoad && <button className="cursor-pointer underline" onClick={retryLoad}>Retry</button>}
      </p>}
    </section>
  );
}
