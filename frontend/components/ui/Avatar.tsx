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
    "bg-linear-to-br from-accent/70 to-accent shadow-[0_6px_16px_-8px_var(--accent)] ring-2 ring-white/80",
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
