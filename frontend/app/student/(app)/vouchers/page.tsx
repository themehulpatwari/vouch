import type { Metadata } from "next";

import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "Vouchers" };

export default function Page() {
  return <PlaceholderPage title="Vouchers" subtitle="Professors who can vouch for your work." />;
}
