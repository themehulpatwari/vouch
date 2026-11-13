import { CommentCount } from "@/components/domain/CommentCount";
import { IconTile } from "@/components/ui/IconTile";
import { ListRow } from "@/components/ui/ListRow";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/format";
import { MOMENT_TYPES } from "@/lib/moment-types";
import type { Moment } from "@/lib/types";

/** A logged moment with its confirmation status (student "Recent Moments", professor lists) */
type MomentRowProps = {
  moment: Moment;
  href?: string;
  /** Added to the meta line, for lists where it matters who's on the other side, e.g. "Prof. Minea" */
  person?: string;
  /** Shown next to the status */
  commentCount?: number;
};

export function MomentRow({ moment, href, person, commentCount = 0 }: MomentRowProps) {
  const { icon, color } = MOMENT_TYPES[moment.type];

  return (
    <ListRow
      href={href}
      leading={<IconTile icon={icon} color={color} />}
      title={moment.title}
      meta={[moment.courseCode, formatDate(moment.date), person].filter(Boolean).join(" • ")}
      trailing={
        <div className="flex items-center gap-2">
          <CommentCount count={commentCount} />
          <StatusBadge status={moment.status} />
        </div>
      }
    />
  );
}
