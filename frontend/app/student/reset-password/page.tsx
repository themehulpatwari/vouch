import type { Metadata } from "next";

import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { AuthLayout } from "@/components/layout/AuthLayout";

export const metadata: Metadata = { title: "Reset Password" };

export default function StudentResetPasswordPage() {
  return (
    <AuthLayout role="student">
      <ResetPasswordForm role="student" />
    </AuthLayout>
  );
}
