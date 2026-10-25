import type { Metadata } from "next";

import { MomentsList } from "@/app/student/(app)/moments/MomentsList";

export const metadata: Metadata = { title: "Moments" };

export default function Page() {
  return <MomentsList />;
}
