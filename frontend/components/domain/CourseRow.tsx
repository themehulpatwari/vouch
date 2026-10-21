import type { ReactNode } from "react";

import { IconTile } from "@/components/ui/IconTile";
import { ListRow } from "@/components/ui/ListRow";
import { courseTile } from "@/lib/moment-types";
import type { Course } from "@/lib/types";

type CourseRowProps = {
  course: Pick<Course, "code" | "name" | "term">;
  /** Position in the list; picks the icon and color */
  index: number;
  href?: string;
  /**
   * Right side, which differs by role:
   * professor shows student/moment counts, student shows moment count + avatars + chevron
   */
  trailing?: ReactNode;
};

export function CourseRow({ course, index, href, trailing }: CourseRowProps) {
  const { icon, color } = courseTile(index);

  return (
    <ListRow
      href={href}
      className="py-3"
      leading={<IconTile icon={icon} color={color} size="lg" />}
      title={course.code}
      meta={[<span key="name" className="text-fg-secondary">{course.name}</span>, course.term]}
      trailing={trailing}
    />
  );
}
