import type { Metadata } from "next";

import { ProfessorMomentsList } from "@/app/professor/(app)/moments/ProfessorMomentsList";

export const metadata: Metadata = { title: "Pending Confirmations" };

export default function Page() {
  return (
    <ProfessorMomentsList
      title="Pending Confirmations"
      subtitle="Student moments waiting for your review. Open one to read and reply to comments."
      statuses={["pending"]}
    />
  );
}
