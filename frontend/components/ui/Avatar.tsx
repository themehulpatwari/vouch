
import Image from "next/image";

import { cn } from "@/lib/cn";

const SIZES = {
  sm: { box: "size-6 text-[11px]", px: 24 },
  md: { box: "size-10 text-sm", px: 40 },
};

type AvatarProps = {
  name: string;
  src?: string;
  size?: keyof typeof SIZES;
  className?: string;
};

export function Avatar({ name, src, size = "md", className }: AvatarProps) {
  const classes = cn(
    "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold text-accent-fg",
    "bg-linear-to-br from-accent-fill/70 to-accent-fill shadow-[0_6px_16px_-8px_var(--accent)] ring-2 ring-highlight/80",
    SIZES[size].box,
    className,
  );

  if (src) {
    return (
      <Image src={src} alt={name} width={SIZES[size].px} height={SIZES[size].px} className={classes} />
    );
  }

  return (
    <span className={classes} role="img" aria-label={name}>
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

type AvatarStackProps = {
  people: { name: string; src?: string }[];
  /** Show at most this many; the rest collapse into a "+N" bubble */
  max?: number;
  className?: string;
};

/** Small overlapping avatars, e.g. the professors on a course */
export function AvatarStack({ people, max = 3, className }: AvatarStackProps) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;

  return (
    <div className={cn("flex -space-x-2", className)}>
      {shown.map((p) => (
        <Avatar key={p.name} name={p.name} src={p.src} size="sm" />
      ))}
      {extra > 0 && (
        <span className="inline-flex size-6 items-center justify-center rounded-full bg-glass-strong text-[10px] font-semibold text-fg-secondary ring-2 ring-highlight/80">
          +{extra}
        </span>
      )}
    </div>
  );
}
