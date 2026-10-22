import type { Metadata } from "next";

import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "Moments" };

export default function Page() {
  return <PlaceholderPage title="Moments" subtitle="Everything you've logged, and whether it's been confirmed." />;
}
