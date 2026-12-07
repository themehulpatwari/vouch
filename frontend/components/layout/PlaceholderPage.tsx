import type { ReactNode } from "react";
import { Hammer } from "lucide-react";

import { TopBar } from "@/components/layout/TopBar";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

/** Stand-in for nav pages that haven't been built yet, so the sidebar never 404s */
export function PlaceholderPage({ title, subtitle, children }: { title: string; subtitle: string; children?: ReactNode }) {
  return (
    <>
      <TopBar title={title} subtitle={subtitle} />
      <Card className="animate-rise motion-reduce:animate-none">
        {children ?? (
          <EmptyState
            icon={Hammer}
            color="purple"
            title="Coming soon"
            description="This page hasn't been built yet."
          />
        )}
      </Card>
    </>
  );
}
