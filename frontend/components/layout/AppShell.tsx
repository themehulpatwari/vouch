import type { ReactNode } from "react";

import { AuthGate } from "@/components/auth/AuthGate";
import { AuroraBackground } from "@/components/layout/AuroraBackground";
import { Sidebar } from "@/components/layout/Sidebar";
import type { Role } from "@/lib/types";

/** Sidebar + content area for every signed-in page. The content waits for AuthGate to confirm the session. Sets `data-role`, which picks the accent and aurora colors. */
export function AppShell({ role, children }: { role: Role; children: ReactNode }) {
  return (
    <div data-role={role} className="relative isolate flex min-h-screen text-fg">
      <AuroraBackground />
      <Sidebar role={role} />
      <main className="min-w-0 flex-1 px-4 py-6 md:py-7 md:pr-8 md:pl-4">
        <AuthGate role={role}>{children}</AuthGate>
      </main>
    </div>
  );
}
