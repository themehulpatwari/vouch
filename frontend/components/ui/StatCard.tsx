import type { LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";

import { Card } from "@/components/ui/Card";
import { IconTile } from "@/components/ui/IconTile";
import { cn } from "@/lib/cn";
import type { TileColor } from "@/lib/types";

type StatCardProps = {
  icon: LucideIcon;
  color: TileColor;
  value: number;
  label: string;
  sublabel: string;
  className?: string;
  style?: CSSProperties;
};

export function StatCard({ icon, color, value, label, sublabel, className, style }: StatCardProps) {
  return (
    <Card
      style={style}
      className={cn(
        "flex items-center gap-4 p-5 transition-[box-shadow,transform] duration-500 ease-smooth hover:-translate-y-0.5 hover:shadow-glass-hover",
        className,
      )}
    >
      <IconTile icon={icon} color={color} size="lg" variant="vivid" />
      <div className="min-w-0">
        {/* key restarts the pop animation whenever the number changes */}
        <p
          key={value}
          className="origin-left animate-pop text-[26px] leading-tight font-semibold tracking-tight text-fg tabular-nums motion-reduce:animate-none"
        >
          {value}
        </p>
        <p className="text-sm font-medium text-fg">{label}</p>
        <p className="truncate text-xs text-muted">{sublabel}</p>
      </div>
    </Card>
  );
}
