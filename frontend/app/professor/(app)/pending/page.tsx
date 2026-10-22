import type { Metadata } from "next";

import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "Pending Confirmations" };

export default function Page() {
  return <PlaceholderPage title="Pending Confirmations" subtitle="Student moments waiting for your review." />;
}
