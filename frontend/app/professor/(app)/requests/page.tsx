import type { Metadata } from "next";

import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "Recommendation Requests" };

export default function Page() {
  return <PlaceholderPage title="Recommendation Requests" subtitle="Students asking you for a letter of recommendation." />;
}
