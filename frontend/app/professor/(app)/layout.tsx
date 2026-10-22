import type { ReactNode } from "react";

import { AppShell } from "@/components/layout/AppShell";

export default function ProfessorLayout({ children }: { children: ReactNode }) {
  return <AppShell role="professor">{children}</AppShell>;
}
