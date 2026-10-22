import type { Metadata } from "next";

import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "Courses" };

export default function Page() {
  return <PlaceholderPage title="Courses" subtitle="The courses you're taking this semester." />;
}
