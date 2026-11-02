import type { Metadata } from "next";

import { ProfessorVerificationPanel } from "@/components/auth/ProfessorVerificationPanel";
import { AuthLayout } from "@/components/layout/AuthLayout";

export const metadata: Metadata = { title: "Professor Verification" };

export default function ProfessorVerifyPage() {
  return (
    <AuthLayout role="professor">
      <ProfessorVerificationPanel />
    </AuthLayout>
  );
}
