"use client";

import { NavItem } from "@/components/layout/NavItem";
import { Logo } from "@/components/ui/Logo";
import { NAV } from "@/lib/nav";
import type { Role } from "@/lib/types";

// Client component because the nav icons are components, which can't be passed from the server
export function Sidebar({ role }: { role: Role }) {
  const { items, settings, signOut } = NAV[role];

  return (
    <aside className="app-sidebar sticky top-0 h-screen w-[84px] shrink-0 p-3 md:w-[244px]">
      <div className="glass flex h-full flex-col rounded-panel px-3 py-5 shadow-glass">
        <div className="mb-7 flex justify-center px-1 md:justify-start md:px-2">
          <Logo href={items[0].href} className="md:hidden" markOnly size={32} />
          <Logo href={items[0].href} className="hidden md:inline-flex" size={30} />
        </div>

        <nav aria-label="Main" className="flex flex-col gap-1">
          {items.map((item) => (
            <NavItem key={item.href} {...item} />
          ))}
        </nav>

        <div className="mt-auto border-t border-glass-border pt-3">
          <NavItem {...settings} />
          {/* The logout page does the signing out */}
          <NavItem {...signOut} />
        </div>
      </div>
    </aside>
  );
}
