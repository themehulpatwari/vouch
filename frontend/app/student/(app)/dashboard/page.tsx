import type { Metadata } from "next";

import { StudentDashboard } from "@/app/student/(app)/dashboard/StudentDashboard";

export const metadata: Metadata = { title: "Student Dashboard" };

export default function StudentDashboardPage() {
  return <StudentDashboard />;
}
