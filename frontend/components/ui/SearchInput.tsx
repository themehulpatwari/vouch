"use client";

import { Search } from "lucide-react";
import { type ComponentProps, useEffect, useRef } from "react";

import { cn } from "@/lib/cn";

type SearchInputProps = Omit<ComponentProps<"input">, "type"> & {
  "aria-label": string;
  /** Focus this input with ⌘K / Ctrl+K. Only enable it on one input per page. */
  shortcut?: boolean;
};

export function SearchInput({ className, shortcut = false, ...props }: SearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!shortcut) return;
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shortcut]);

  // The glass input is its own layer (backdrop-filter), so the icon and ⌘K hint need z-10 to sit on top
  return (
    <div className={cn("group relative", className)}>
      <Search
        aria-hidden
        size={16}
        strokeWidth={1.75}
        className="pointer-events-none absolute top-1/2 left-3.5 z-10 -translate-y-1/2 text-muted transition-colors group-focus-within:text-accent"
      />
      <input
        ref={inputRef}
        type="search"
        className={cn(
          "glass-strong h-10 w-full rounded-full pl-10 text-sm text-fg shadow-glass placeholder:text-subtle",
          "transition-[box-shadow] duration-300 ease-smooth focus:shadow-glass-hover focus:ring-2 focus:ring-accent/25 focus:outline-none",
          "[&::-webkit-search-cancel-button]:hidden",
          shortcut ? "pr-14" : "pr-4",
        )}
        {...props}
      />
      {shortcut && (
        <kbd className="pointer-events-none absolute top-1/2 right-3 z-10 -translate-y-1/2 rounded-md border border-border bg-surface/70 px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted transition-opacity group-focus-within:opacity-0">
          ⌘K
        </kbd>
      )}
    </div>
  );
}
