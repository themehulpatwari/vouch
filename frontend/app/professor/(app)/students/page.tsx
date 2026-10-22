import type { Metadata } from "next";

import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "My Students" };

export default function Page() {
  return <PlaceholderPage title="My Students" subtitle="Everyone enrolled in your courses this semester." />;
}
