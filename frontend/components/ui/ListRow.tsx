import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

type ListRowProps = {
  leading?: ReactNode;
  title: ReactNode;
  /** One or more lines under the title (strings or elements) */
  meta?: ReactNode | ReactNode[];
  trailing?: ReactNode;
  /** Makes the whole row a link. Don't combine with buttons in `trailing`. */
  href?: string;
  className?: string;
};

export function ListRow({ leading, title, meta, trailing, href, className }: ListRowProps) {
  const metaLines = Array.isArray(meta) ? meta : meta ? [meta] : [];
  // Rows sit inside a glass card, so they're a lighter tint with no blur of their own
  const classes = cn(
    "flex items-center gap-3 rounded-row border border-glass-border bg-glass-subtle px-3 py-2.5",
    "transition-[background-color,box-shadow,translate] duration-300 ease-smooth",
    "hover:-translate-y-px hover:bg-glass-strong hover:shadow-glass",
    href && "focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:outline-none",
    className,
  );

  const content = (
    <>
      {leading}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-fg">{title}</p>
        {metaLines.map((line, i) => (
          <p key={i} className="truncate text-xs text-muted">
            {line}
          </p>
        ))}
      </div>
      {trailing}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={classes}>
        {content}
      </Link>
    );
  }
  return <div className={classes}>{content}</div>;
}
