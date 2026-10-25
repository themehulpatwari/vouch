import type { Metadata } from "next";

import { SignInForm } from "@/components/auth/SignInForm";
import { AuthLayout } from "@/components/layout/AuthLayout";

export const metadata: Metadata = { title: "Professor Sign In" };

export default function ProfessorLoginPage() {
  return (
    <AuthLayout role="professor">
      <SignInForm role="professor" />
    </AuthLayout>
  );
}
