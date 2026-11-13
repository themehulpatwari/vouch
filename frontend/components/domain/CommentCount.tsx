import { MessageSquare } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/cn";

type CommentCountProps = {
  count: number;
  /** Makes it a link to the moment's comments, for rows that aren't links themselves */
  href?: string;
  /** What the comments are on, for screen readers, e.g. "Final Presentation by Dat Nguyen" */
  subject?: string;
  tabIndex?: number;
  className?: string;
};

/**
 * How many comments a moment has, as a small icon and number. Looks the same on every row,
 * student or professor; as a link it only adds a hover state.
 */
export function CommentCount({ count, href, subject, tabIndex, className }: CommentCountProps) {
  const label = `${count} comment${count === 1 ? "" : "s"}`;
  const classes = cn(
    "inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-medium text-muted tabular-nums",
    className,
  );
  const content = (
    <>
      <MessageSquare size={14} strokeWidth={1.75} aria-hidden />
      <span aria-hidden>{count}</span>
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        title={label}
        aria-label={subject ? `Comments on ${subject}: ${label}` : label}
        tabIndex={tabIndex}
        className={cn(
          classes,
          "transition-colors duration-300 ease-smooth hover:bg-glass-strong hover:text-fg",
          "focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:outline-none",
        )}
      >
        {content}
      </Link>
    );
  }

  return (
    <span className={classes} title={label}>
      {content}
      <span className="sr-only">{label}</span>
    </span>
  );
}
