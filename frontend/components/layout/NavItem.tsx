"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/cn";
import type { NavEntry } from "@/lib/nav";

export function NavItem({ label, href, icon: Icon }: NavEntry) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      title={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex min-h-10 items-center justify-center gap-3 rounded-row px-3 py-2 text-sm leading-tight md:justify-start",
        "transition-[background-color,box-shadow,color] duration-300 ease-smooth",
        "focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:outline-none",
        active
          ? "bg-(--sidebar-active) font-semibold text-fg inset-ring inset-ring-(--sidebar-line)"
          : "text-fg-secondary hover:bg-glass-subtle hover:text-fg",
      )}
    >
      <Icon
        size={18}
        strokeWidth={active ? 2 : 1.75}
        aria-hidden
        className={cn(
          "shrink-0 transition-[color,transform] duration-300 ease-smooth group-hover:scale-110",
          active ? "text-accent" : "text-muted group-hover:text-fg",
        )}
      />
      <span className="sr-only whitespace-nowrap md:not-sr-only">{label}</span>
    </Link>
  );
}
