"use client";

import { type LucideIcon, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";

import { buttonStyles } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

export type MenuItem = {
  label: string;
  icon?: LucideIcon;
  /** Either a link... */
  href?: string;
  /** ...or an action */
  onSelect?: () => void;
  tone?: "default" | "danger";
};

type MenuProps = {
  /** Screen reader label for the "…" trigger, e.g. "More actions for Final Project Presentation" */
  label: string;
  items: MenuItem[];
};

/** A "…" button that opens a small dropdown of actions */
export function Menu({ label, items }: MenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    rootRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();

    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const menuItems = [
      ...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ];
    const current = menuItems.indexOf(document.activeElement as HTMLElement);

    if (event.key === "Escape" || event.key === "Tab") {
      event.preventDefault();
      close();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      menuItems[(current + 1) % menuItems.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      menuItems[(current - 1 + menuItems.length) % menuItems.length]?.focus();
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
        className={buttonStyles({ variant: "ghost", size: "icon" })}
      >
        <MoreHorizontal strokeWidth={1.75} />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          onKeyDown={onMenuKeyDown}
          // Nearly opaque: text over busy rows needs to stay readable
          className="absolute top-full right-0 z-20 mt-1.5 w-48 origin-top-right animate-menu-in rounded-row border border-glass-border bg-surface/90 p-1 shadow-overlay backdrop-blur-2xl backdrop-saturate-200 motion-reduce:animate-none"
        >
          {items.map(({ label: itemLabel, icon: Icon, href, onSelect, tone = "default" }) => {
            const classes = cn(
              "flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-control px-3 text-left text-sm outline-none transition-colors duration-200",
              tone === "danger"
                ? "text-danger hover:bg-danger-soft focus-visible:bg-danger-soft"
                : "text-fg-secondary hover:bg-surface hover:text-fg focus-visible:bg-surface",
            );
            const icon = Icon && <Icon size={16} strokeWidth={1.75} aria-hidden />;

            return href ? (
              <Link key={itemLabel} href={href} role="menuitem" className={classes}>
                {icon}
                {itemLabel}
              </Link>
            ) : (
              <button
                key={itemLabel}
                type="button"
                role="menuitem"
                className={classes}
                onClick={() => {
                  setOpen(false);
                  onSelect?.();
                }}
              >
                {icon}
                {itemLabel}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
