import {
  BookA,
  BookOpen,
  FileCheck2,
  FilePenLine,
  FileText,
  type LucideIcon,
  MessageSquare,
  Users,
  UsersRound,
} from "lucide-react";

import type { MomentType, TileColor } from "@/lib/types";

type TileStyle = { icon: LucideIcon; color: TileColor };

/** One look per moment type, shared by both dashboards */
export const MOMENT_TYPES: Record<MomentType, TileStyle & { label: string }> = {
  presentation: { label: "Presentation", icon: FileText, color: "blue" },
  discussion: { label: "Discussion", icon: MessageSquare, color: "amber" },
  grade: { label: "Grade", icon: FileCheck2, color: "green" },
  meeting: { label: "Meeting", icon: Users, color: "purple" },
  tutoring: { label: "Homework help", icon: UsersRound, color: "amber" },
};

const COURSE_TILES: TileStyle[] = [
  { icon: BookOpen, color: "green" },
  { icon: BookA, color: "blue" },
  { icon: FilePenLine, color: "purple" },
];

/** Rotates by position in the list, so neighbouring courses never share a look */
export function courseTile(index: number): TileStyle {
  return COURSE_TILES[index % COURSE_TILES.length];
}
