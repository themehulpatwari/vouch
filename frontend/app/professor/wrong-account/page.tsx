import type { Metadata } from "next";

import { WrongAccountPanel } from "@/components/auth/WrongAccountPanel";
import { AuthLayout } from "@/components/layout/AuthLayout";

export const metadata: Metadata = { title: "Use a UMass Account" };

export default function ProfessorWrongAccountPage() {
  return (
    <AuthLayout role="professor">
      <WrongAccountPanel role="professor" />
    </AuthLayout>
  );
}
