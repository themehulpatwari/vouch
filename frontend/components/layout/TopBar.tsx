import type { ReactNode } from "react";

type TopBarProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Right side: search, buttons, bell, avatar */
  actions?: ReactNode;
};

export function TopBar({ title, subtitle, actions }: TopBarProps) {
  return (
    <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
      {/* Animate the text only: an animating parent would break the glass in `actions` */}
      <div className="min-w-0 animate-rise motion-reduce:animate-none">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-fg">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2.5">{actions}</div>}
    </header>
  );
}
