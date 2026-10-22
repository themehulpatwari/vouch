import type { Metadata } from "next";

import { ProfessorDashboard } from "@/app/professor/(app)/dashboard/ProfessorDashboard";
import {
  pendingConfirmations,
  professor,
  professorCourses,
  professorStats,
} from "@/lib/mock/professor";

export const metadata: Metadata = { title: "Professor Dashboard" };

export default function ProfessorDashboardPage() {
  return (
    <ProfessorDashboard
      professorName={professor.name}
      stats={professorStats}
      pending={pendingConfirmations}
      courses={professorCourses}
    />
  );
}
