import type { Metadata } from "next";

import { StudentDashboard } from "@/app/student/(app)/dashboard/StudentDashboard";
import { recentMoments, student, studentCourses, studentStats } from "@/lib/mock/student";

export const metadata: Metadata = { title: "Student Dashboard" };

export default function StudentDashboardPage() {
  return (
    <StudentDashboard
      firstName={student.firstName}
      fullName={student.fullName}
      stats={studentStats}
      moments={recentMoments}
      courses={studentCourses}
    />
  );
}
