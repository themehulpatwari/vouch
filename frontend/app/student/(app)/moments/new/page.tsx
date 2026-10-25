import type { Metadata } from "next";

import { LogMomentForm } from "@/app/student/(app)/moments/new/LogMomentForm";

export const metadata: Metadata = { title: "Log a Moment" };

export default function LogMomentPage() {
  return <LogMomentForm />;
}
