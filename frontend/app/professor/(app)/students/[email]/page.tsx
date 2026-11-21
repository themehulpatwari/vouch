import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfessorStudentProfile } from "@/components/domain/ProfessorStudents";

export const metadata: Metadata = { title: "Student Profile" };
// Match the existing moment detail routes: the sidebar reads the runtime URL.
export const instant = false;

export default function Page({ params }: { params: Promise<{ email: string }> }) {
  return <Suspense fallback={<p role="status">Loading student…</p>}>
    {params.then(({ email }) => <ProfessorStudentProfile email={email} />)}
  </Suspense>;
}
