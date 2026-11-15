import type { Metadata } from "next";

import { ProfessorMomentsScreen } from "@/components/domain/ProfessorMomentsScreen";

export const metadata: Metadata = { title: "Confirmed Moments" };

export default function Page() {
  return (
    <ProfessorMomentsScreen
      title="Confirmed Moments"
      subtitle="Everything you've confirmed or declined. Comments stay open on each one."
      defaultStatus="reviewed"
    />
  );
}
