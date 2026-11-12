import type { Metadata } from "next";

import { ApprovalQueue } from "@/components/admin/ApprovalQueue";
import { AuroraBackground } from "@/components/layout/AuroraBackground";
import { Logo } from "@/components/ui/Logo";

export const metadata: Metadata = { title: "Admin · Professor requests" };

/** Admin-only page for reviewing professor access requests. Not in the nav: admins open it directly. */
export default function AdminPage() {
  return (
    <main data-role="professor" className="relative isolate mx-auto min-h-screen max-w-2xl px-4 py-10">
      <AuroraBackground />
      <Logo />
      <h1 className="mt-8 mb-1 text-2xl font-semibold tracking-tight text-fg">Professor requests</h1>
      <p className="mb-6 text-sm text-muted">Approve someone to give their account the professor role.</p>
      <ApprovalQueue />
    </main>
  );
}
