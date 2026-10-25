import { IconTile } from "@/components/ui/IconTile";
import { ListRow } from "@/components/ui/ListRow";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/format";
import { MOMENT_TYPES } from "@/lib/moment-types";
import type { Moment } from "@/lib/types";

/** A logged moment with its confirmation status (student "Recent Moments") */
type MomentRowProps = {
  moment: Moment;
  href?: string;
  /** Adds "Prof. {name}" to the meta line, for lists where it matters who's vouching */
  professorName?: string;
};

export function MomentRow({ moment, href, professorName }: MomentRowProps) {
  const { icon, color } = MOMENT_TYPES[moment.type];

  return (
    <ListRow
      href={href}
      leading={<IconTile icon={icon} color={color} />}
      title={moment.title}
      meta={[moment.courseCode, formatDate(moment.date), professorName && `Prof. ${professorName}`]
        .filter(Boolean)
        .join(" • ")}
      trailing={<StatusBadge status={moment.status} />}
    />
  );
}
