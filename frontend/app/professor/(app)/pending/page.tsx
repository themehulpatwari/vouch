import type { Metadata } from "next";

import { ProfessorMomentsScreen } from "@/components/domain/ProfessorMomentsScreen";

export const metadata: Metadata = { title: "Pending Confirmations" };

export default function Page() {
  return (
    <ProfessorMomentsScreen
      title="Pending Confirmations"
      subtitle="Student moments waiting for your review. Open one to read and reply to comments."
      defaultStatus="pending"
    />
  );
}
