"use client";

import { CircleCheck, CircleX } from "lucide-react";

import { MomentRow } from "@/components/domain/MomentRow";
import { TopBar } from "@/components/layout/TopBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormMessage } from "@/components/ui/FormMessage";
import { SectionCard } from "@/components/ui/SectionCard";
import { useProfessorMoments } from "@/lib/data/useProfessorMoments";

// Looked up here, not passed in, because icons can't cross from the server page
const SECTIONS = {
  confirmed: {
    title: "Confirmed",
    icon: CircleCheck,
    color: "green",
    empty: "Moments you confirm show up here.",
  },
  declined: {
    title: "Declined",
    icon: CircleX,
    color: "purple",
    empty: "Nothing declined.",
  },
} as const;

type ProfessorMomentsListProps = {
  title: string;
  subtitle: string;
  /** One card per status, in this order. Every card but the first is hidden while empty. */
  statuses: (keyof typeof SECTIONS)[];
};

/**
 * The reviewed vouch requests sent to the signed-in professor, by status. Each row opens the
 * moment, where the professor and student can still comment (and a declined one can be confirmed).
 * Pending ones have their own page with Confirm buttons (pending/PendingConfirmations.tsx).
 * SCRUM-33 integration: retain this original UI and read moments through the
 * shared adapter. The frontend branch uses its new browser on the confirmed route.
 */
export function ProfessorMomentsList({ title, subtitle, statuses }: ProfessorMomentsListProps) {
  const { moments, loaded, error } = useProfessorMoments();

  return (
    <>
      <TopBar title={title} subtitle={subtitle} />

      <div className="flex max-w-3xl flex-col gap-5">
        {statuses.map((status, index) => {
          const section = SECTIONS[status];
          const rows = moments.filter((m) => m.status === status);
          if (index > 0 && rows.length === 0) return null;

          return (
            <SectionCard
              key={status}
              title={section.title}
              className="animate-rise motion-reduce:animate-none"
              style={{ animationDelay: `${index * 70}ms` }}
            >
              {rows.length > 0 ? (
                <div className="flex flex-col gap-2">
                  {rows.map((moment) => (
                    <MomentRow
                      key={moment.id}
                      moment={moment}
                      href={`/professor/moments/${moment.id}`}
                      person={moment.studentName}
                      commentCount={moment.commentCount}
                    />
                  ))}
                </div>
              ) : !loaded ? (
                <p className="text-sm text-muted" aria-busy="true">
                  Loading moments…
                </p>
              ) : error ? (
                <FormMessage tone="error">{error}</FormMessage>
              ) : (
                <EmptyState icon={section.icon} color={section.color} title="Nothing here yet" description={section.empty} />
              )}
            </SectionCard>
          );
        })}
      </div>
    </>
  );
}
