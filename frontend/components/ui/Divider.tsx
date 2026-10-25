import { cn } from "@/lib/cn";

/** A hairline with an optional word in the middle, e.g. "or" between sign-in options */
export function Divider({ label, className }: { label?: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3 text-xs text-subtle", className)} role="separator">
      <span className="h-px flex-1 bg-border" />
      {label}
      {label && <span className="h-px flex-1 bg-border" />}
    </div>
  );
}
