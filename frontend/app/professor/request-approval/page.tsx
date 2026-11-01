import type { Metadata } from "next";

import { ProfessorApprovalForm } from "@/components/auth/ProfessorApprovalForm";
import { AuthLayout } from "@/components/layout/AuthLayout";

export const metadata: Metadata = { title: "Request Professor Access" };

export default function ProfessorApprovalPage() {
  return <AuthLayout role="professor"><ProfessorApprovalForm /></AuthLayout>;
}
