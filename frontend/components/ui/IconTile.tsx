import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";
import type { TileColor } from "@/lib/types";

// Full class names written out so Tailwind can find them
const SOFT: Record<TileColor, string> = {
  blue: "bg-tile-blue-soft text-tile-blue",
  green: "bg-tile-green-soft text-tile-green",
  amber: "bg-tile-amber-soft text-tile-amber",
  purple: "bg-tile-purple-soft text-tile-purple",
};

// Apple-style app icon: gradient fill, white glyph, colored glow
const VIVID: Record<TileColor, string> = {
  blue: "bg-linear-to-br from-tile-blue/75 to-tile-blue shadow-[0_8px_20px_-8px_var(--tile-blue)]",
  green: "bg-linear-to-br from-tile-green/75 to-tile-green shadow-[0_8px_20px_-8px_var(--tile-green)]",
  amber: "bg-linear-to-br from-tile-amber/75 to-tile-amber shadow-[0_8px_20px_-8px_var(--tile-amber)]",
  purple: "bg-linear-to-br from-tile-purple/75 to-tile-purple shadow-[0_8px_20px_-8px_var(--tile-purple)]",
};

const SIZES = {
  md: { box: "size-9 rounded-control", icon: 18 },
  lg: { box: "size-11 rounded-row", icon: 22 },
};

type IconTileProps = {
  icon: LucideIcon;
  color: TileColor;
  size?: keyof typeof SIZES;
  /** soft: pastel tile (list rows). vivid: gradient tile with glow (stat cards) */
  variant?: "soft" | "vivid";
  className?: string;
};

export function IconTile({ icon: Icon, color, size = "md", variant = "soft", className }: IconTileProps) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center ring-1 ring-highlight/60 ring-inset",
        SIZES[size].box,
        variant === "vivid" ? cn(VIVID[color], "text-white") : SOFT[color],
        className,
      )}
    >
      <Icon size={SIZES[size].icon} strokeWidth={variant === "vivid" ? 2 : 1.75} />
    </span>
  );
}
