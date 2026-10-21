import type { Metadata } from "next";

import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "Confirmed Moments" };

export default function Page() {
  return <PlaceholderPage title="Confirmed Moments" subtitle="Everything you've confirmed so far." />;
}
