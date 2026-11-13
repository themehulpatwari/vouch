import type { Metadata } from "next";

import { ProfessorMomentsList } from "@/app/professor/(app)/moments/ProfessorMomentsList";

export const metadata: Metadata = { title: "Confirmed Moments" };

export default function Page() {
  return (
    <ProfessorMomentsList
      title="Confirmed Moments"
      subtitle="Everything you've confirmed or declined. Comments stay open on each one."
      statuses={["confirmed", "declined"]}
    />
  );
}
