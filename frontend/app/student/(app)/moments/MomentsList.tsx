"use client";

import { FileText, Plus } from "lucide-react";
import Link from "next/link";

import { useCurrentUser } from "@/components/auth/AuthGate";
import { MomentRow } from "@/components/domain/MomentRow";
import { TopBar } from "@/components/layout/TopBar";
import { buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { SectionCard } from "@/components/ui/SectionCard";
import { useMomentsFor } from "@/lib/data/moments";

/** Everything the student has logged, with who's vouching and whether they've confirmed */
export function MomentsList() {
  const user = useCurrentUser();
  const moments = useMomentsFor(user.email, "student");

  return (
    <>
      <TopBar
        title="Moments"
        subtitle="Everything you've logged, and whether it's been confirmed."
        actions={
          <Link href="/student/moments/new" className={buttonStyles()}>
            <Plus strokeWidth={2} aria-hidden />
            Log a Moment
          </Link>
        }
      />

      <SectionCard title="All Moments" className="max-w-3xl animate-rise motion-reduce:animate-none">
        {moments.length > 0 ? (
          <div className="flex flex-col gap-2">
            {moments.map((moment) => (
              <MomentRow
                key={moment.id}
                moment={moment}
                href={`/student/moments/${moment.id}`}
                person={moment.professorName && `Prof. ${moment.professorName}`}
                commentCount={moment.commentCount}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={FileText}
            color="blue"
            title="No moments yet"
            description="Log what you do in class, office hours, or projects so a professor can confirm it."
            action={
              <Link href="/student/moments/new" className={buttonStyles({ size: "sm" })}>
                <Plus strokeWidth={2} aria-hidden />
                Log your first moment
              </Link>
            }
          />
        )}
      </SectionCard>
    </>
  );
}
