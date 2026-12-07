import { cn } from "@/lib/cn";
import type { MomentStatus } from "@/lib/types";

const STATUS: Record<MomentStatus, { label: string; className: string; dot: string }> = {
  confirmed: { label: "Confirmed", className: "bg-success-soft text-success", dot: "bg-success" },
  pending: { label: "Pending", className: "bg-warning-soft text-warning", dot: "bg-warning" },
  declined: { label: "Declined", className: "bg-danger-soft text-danger", dot: "bg-danger" },
};

export function StatusBadge({ status, className }: { status: MomentStatus; className?: string }) {
  const { label, className: colors, dot } = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium ring-1 ring-highlight/60 ring-inset",
        colors,
        className,
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", dot)} />
      {label}
    </span>
  );
}
