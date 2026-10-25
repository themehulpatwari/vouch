import type { Metadata } from "next";

import { ProfessorDashboard } from "@/app/professor/(app)/dashboard/ProfessorDashboard";

export const metadata: Metadata = { title: "Professor Dashboard" };

export default function ProfessorDashboardPage() {
  return <ProfessorDashboard />;
}
