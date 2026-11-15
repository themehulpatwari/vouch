import type { Metadata } from "next";

import { ProfessorMomentsScreen } from "@/components/domain/ProfessorMomentsScreen";

export const metadata: Metadata = { title: "Pending Confirmations" };

// SCRUM-33 frontend: mount the shared browser on the existing pending route.
// The pending scope hides the status filter. PendingConfirmations.tsx is retained.
export default function Page() {
  return (
    <ProfessorMomentsScreen
      title="Pending Confirmations"
      subtitle="Student moments waiting for your review. Open one to read and reply to comments."
      defaultStatus="pending"
    />
  );
}
