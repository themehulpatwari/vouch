import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

type ListRowProps = {
  leading?: ReactNode;
  title: ReactNode;
  /** One or more lines under the title (strings or elements) */
  meta?: ReactNode | ReactNode[];
  /** Right side. Buttons and menus here stay clickable on a row with `href`. */
  trailing?: ReactNode;
  /** Makes the whole row a link (everywhere except `trailing`) */
  href?: string;
  className?: string;
};

export function ListRow({ leading, title, meta, trailing, href, className }: ListRowProps) {
  const metaLines = Array.isArray(meta) ? meta : meta ? [meta] : [];

  return (
    // Rows sit inside a glass card, so they're a lighter tint with no blur of their own
    <div
      className={cn(
        "list-row flex items-center gap-3 rounded-row border border-glass-border bg-glass-subtle px-3 py-2.5",
        "transition-[background-color,box-shadow,translate] duration-300 ease-smooth",
        "hover:-translate-y-px hover:bg-glass-strong hover:shadow-glass",
        // The ring shows on the row when its link has keyboard focus
        href && "relative has-[a[data-row-link]:focus-visible]:ring-2 has-[a[data-row-link]:focus-visible]:ring-accent/30",
        className,
      )}
    >
      {leading}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-fg">
          {href ? (
            // Its ::after covers the whole row, so a click anywhere opens the link. A real
            // <a> around the row couldn't hold the buttons some rows have in `trailing`.
            <Link href={href} data-row-link className="outline-none after:absolute after:inset-0 after:rounded-row">
              {title}
            </Link>
          ) : (
            title
          )}
        </p>
        {metaLines.map((line, i) => (
          <p key={i} className="truncate text-xs text-muted">
            {line}
          </p>
        ))}
      </div>
      {/* Above the link's overlay, so its buttons and menus get their own clicks. Anything
          else there (a status badge) lets clicks through to the row. */}
      {trailing && (
        <div
          className={cn(
            "shrink-0",
            href &&
              "pointer-events-none relative z-10 [&_[role=menu]]:pointer-events-auto [&_a]:pointer-events-auto [&_button]:pointer-events-auto",
          )}
        >
          {trailing}
        </div>
      )}
    </div>
  );
}
