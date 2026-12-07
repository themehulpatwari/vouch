import type { ComponentProps } from "react";

import { cn } from "@/lib/cn";

type Variant = "primary" | "success" | "danger" | "outline" | "ghost";
type Size = "sm" | "md" | "lg" | "icon";

// Filled buttons: top-lit gradient, inner highlight, and a soft glow in their own color
const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-linear-to-b from-accent-fill/85 to-accent-fill text-accent-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_6px_16px_-8px_var(--accent)] hover:brightness-110",
  // Confirm actions: always green, on both roles
  success:
    "bg-linear-to-b from-success-fill/85 to-success-fill text-success-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_6px_16px_-8px_var(--success)] hover:brightness-110",
  danger: "bg-red-700 text-white hover:bg-red-800 focus-visible:ring-red-700/50",
  outline: "glass-strong text-fg shadow-glass hover:bg-surface",
  ghost: "text-muted hover:bg-glass-strong hover:text-fg",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 rounded-control px-3.5",
  md: "h-10 rounded-control px-4",
  lg: "h-11 rounded-row px-5",
  icon: "size-8 rounded-control",
};

type StyleOptions = { variant?: Variant; size?: Size; className?: string };

/** Button classes, for when a link needs to look like a button */
export function buttonStyles({ variant = "primary", size = "md", className }: StyleOptions = {}) {
  return cn(
    "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 text-sm font-medium whitespace-nowrap",
    "transition-[background-color,box-shadow,filter,scale,color] duration-300 ease-smooth active:scale-[0.96]",
    "focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:outline-none",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:size-4 [&_svg]:shrink-0",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

type ButtonProps = ComponentProps<"button"> & StyleOptions;

export function Button({ variant, size, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonStyles({ variant, size, className })} {...props} />;
}
