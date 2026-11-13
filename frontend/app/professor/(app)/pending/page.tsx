import type { Metadata } from "next";

import { PendingConfirmations } from "@/app/professor/(app)/pending/PendingConfirmations";

export const metadata: Metadata = { title: "Pending Confirmations" };

export default function Page() {
  return <PendingConfirmations />;
}
