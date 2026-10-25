import type { Metadata } from "next";

import { SignOutPanel } from "@/components/auth/SignOutPanel";
import { AuthLayout } from "@/components/layout/AuthLayout";

export const metadata: Metadata = { title: "Signed Out" };

export default function StudentLogoutPage() {
  return (
    <AuthLayout role="student">
      <SignOutPanel role="student" />
    </AuthLayout>
  );
}
