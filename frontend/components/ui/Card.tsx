import type { ComponentProps } from "react";

import { cn } from "@/lib/cn";

/**
 * Frosted glass panel. To animate it in, put `animate-rise` on the Card itself, never
 * on a wrapper: an ancestor with opacity/filter stops backdrop-blur from seeing the page.
 */
export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("glass rounded-card shadow-glass", className)} {...props} />;
}
