"use client";

import { CircleX } from "lucide-react";

import { CommentCount } from "@/components/domain/CommentCount";
import { Button } from "@/components/ui/Button";
import { IconTile } from "@/components/ui/IconTile";
import { ListRow } from "@/components/ui/ListRow";
import { Menu } from "@/components/ui/Menu";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { MOMENT_TYPES } from "@/lib/moment-types";
import type { PendingConfirmation } from "@/lib/types";

/** How long the exit animation runs; remove the row from the list after this */
export const ROW_LEAVE_MS = 350;

type ConfirmationRowProps = {
  item: PendingConfirmation;
  onConfirm: (item: PendingConfirmation) => void;
  onDecline: (item: PendingConfirmation) => void;
  /** The moment's page (with its comments). The whole row links there. */
  href: string;
  commentCount?: number;
  /** Plays the exit animation before the parent removes the row */
  leaving?: boolean;
};

/**
 * Pending request with its existing review actions and exit animation.
 * SCRUM-33 frontend: allow the content to shrink and wrap the actions onto
 * their own line on small screens, keeping the browser free of horizontal overflow.
 */
export function ConfirmationRow({
  item,
  onConfirm,
  onDecline,
  href,
  commentCount = 0,
  leaving = false,
}: ConfirmationRowProps) {
  const { icon, color } = MOMENT_TYPES[item.type];
  const description = `${item.title} by ${item.studentName}`;

  return (
    // Slides right and collapses its height, so the rows below glide up instead of jumping.
    // focus-within lifts the row while its menu is open, so the next row can't cover the menu.
    <div
      className={cn(
        "relative grid duration-[350ms] ease-smooth focus-within:z-10 motion-reduce:transition-none",
        "transition-[grid-template-rows,opacity,translate,filter]",
        leaving ? "grid-rows-[0fr] translate-x-6 opacity-0 blur-[2px]" : "grid-rows-[1fr] opacity-100",
      )}
      aria-hidden={leaving || undefined}
    >
      <div className={cn("min-h-0 min-w-0 pb-2", leaving && "overflow-hidden")}>
        <ListRow
          className="max-sm:flex-wrap max-sm:[&>div:last-child]:flex max-sm:[&>div:last-child]:w-full max-sm:[&>div:last-child]:justify-end"
          href={href}
          leading={<IconTile icon={icon} color={color} />}
          title={item.title}
          meta={[`${item.studentName} • ${item.courseCode}`, formatDate(item.date)]}
          trailing={
            <div className="flex items-center gap-1">
              <CommentCount count={commentCount} className="mr-1" />
              <Button
                variant="success"
                size="sm"
                onClick={() => onConfirm(item)}
                disabled={leaving}
                aria-label={`Confirm ${description}`}
              >
                Confirm
              </Button>
              <Menu
                label={`More actions for ${description}`}
                items={[{ label: "Decline", icon: CircleX, tone: "danger", onSelect: () => onDecline(item) }]}
              />
            </div>
          }
        />
      </div>
    </div>
  );
}
