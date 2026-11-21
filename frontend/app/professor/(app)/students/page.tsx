import type { Metadata } from "next";

import { ProfessorStudents } from "@/components/domain/ProfessorStudents";

export const metadata: Metadata = { title: "My Students" };

export default function Page() {
  return <ProfessorStudents />;
}
