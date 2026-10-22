import type { Metadata } from "next";

import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "Requests" };

export default function Page() {
  return <PlaceholderPage title="Requests" subtitle="Your recommendation letter requests." />;
}
