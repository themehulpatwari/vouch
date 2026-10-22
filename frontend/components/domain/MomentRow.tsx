import { IconTile } from "@/components/ui/IconTile";
import { ListRow } from "@/components/ui/ListRow";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/format";
import { MOMENT_TYPES } from "@/lib/moment-types";
import type { Moment } from "@/lib/types";

/** A logged moment with its confirmation status (student "Recent Moments") */
export function MomentRow({ moment, href }: { moment: Moment; href?: string }) {
  const { icon, color } = MOMENT_TYPES[moment.type];

  return (
    <ListRow
      href={href}
      leading={<IconTile icon={icon} color={color} />}
      title={moment.title}
      meta={`${moment.courseCode} • ${formatDate(moment.date)}`}
      trailing={<StatusBadge status={moment.status} />}
    />
  );
}
