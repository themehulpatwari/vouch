import type { CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/cn";

type SectionCardProps = {
  title: ReactNode;
  /** Right side of the header, usually a ViewAllLink */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
};

export function SectionCard({ title, action, children, className, style }: SectionCardProps) {
  return (
    <section className={cn("glass rounded-card p-5 shadow-glass", className)} style={style}>
      <header className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-fg">
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}
