import { MessageSquare } from "lucide-react";

import { cn } from "@/lib/cn";

/** How many comments a moment has, as a small icon and number. Looks the same on every row. */
export function CommentCount({ count, className }: { count: number; className?: string }) {
  const label = `${count} comment${count === 1 ? "" : "s"}`;

  return (
    <span
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-medium text-muted tabular-nums",
        className,
      )}
      title={label}
    >
      <MessageSquare size={14} strokeWidth={1.75} aria-hidden />
      <span aria-hidden>{count}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
