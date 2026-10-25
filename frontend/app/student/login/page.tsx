import type { Metadata } from "next";

import { SignInForm } from "@/components/auth/SignInForm";
import { AuthLayout } from "@/components/layout/AuthLayout";

export const metadata: Metadata = { title: "Student Sign In" };

export default function StudentLoginPage() {
  return (
    <AuthLayout role="student">
      <SignInForm role="student" />
    </AuthLayout>
  );
}
