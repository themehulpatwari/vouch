import type { Metadata } from "next";

import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { AuthLayout } from "@/components/layout/AuthLayout";

export const metadata: Metadata = { title: "Reset Password" };

export default function ProfessorResetPasswordPage() {
  return (
    <AuthLayout role="professor">
      <ResetPasswordForm role="professor" />
    </AuthLayout>
  );
}
