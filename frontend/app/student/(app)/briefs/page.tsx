import type { Metadata } from "next";

import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "Briefs" };

export default function Page() {
  return <PlaceholderPage title="Briefs" subtitle="Summaries of your moments to share with recommenders." />;
}
