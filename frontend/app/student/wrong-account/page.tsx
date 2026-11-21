import type { Metadata } from "next";

import { WrongAccountPanel } from "@/components/auth/WrongAccountPanel";
import { AuthLayout } from "@/components/layout/AuthLayout";

export const metadata: Metadata = { title: "Use a UMass Account" };

export default function StudentWrongAccountPage() {
  return (
    <AuthLayout role="student">
      <WrongAccountPanel role="student" />
    </AuthLayout>
  );
}
