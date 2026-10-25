import {
  BookOpen,
  CircleCheck,
  Clock,
  FileText,
  House,
  LogOut,
  type LucideIcon,
  Settings,
  Users,
} from "lucide-react";

import type { Role } from "@/lib/types";

export type NavEntry = { label: string; href: string; icon: LucideIcon };

type RoleNav = { items: NavEntry[]; settings: NavEntry; signOut: NavEntry };

export const NAV: Record<Role, RoleNav> = {
  student: {
    items: [
      { label: "Dashboard", href: "/student/dashboard", icon: House },
      { label: "Courses", href: "/student/courses", icon: BookOpen },
      { label: "Moments", href: "/student/moments", icon: FileText },
      { label: "Vouchers", href: "/student/vouchers", icon: FileText },
      { label: "Briefs", href: "/student/briefs", icon: FileText },
      { label: "Requests", href: "/student/requests", icon: FileText },
    ],
    settings: { label: "Settings", href: "/student/settings", icon: Settings },
    signOut: { label: "Sign out", href: "/student/logout", icon: LogOut },
  },
  professor: {
    items: [
      { label: "Dashboard", href: "/professor/dashboard", icon: House },
      { label: "My Students", href: "/professor/students", icon: Users },
      { label: "Courses", href: "/professor/courses", icon: BookOpen },
      { label: "Pending Confirmations", href: "/professor/pending", icon: Clock },
      { label: "Confirmed Moments", href: "/professor/confirmed", icon: CircleCheck },
      { label: "Recommendation Requests", href: "/professor/requests", icon: FileText },
    ],
    settings: { label: "Settings", href: "/professor/settings", icon: Settings },
    signOut: { label: "Sign out", href: "/professor/logout", icon: LogOut },
  },
};
