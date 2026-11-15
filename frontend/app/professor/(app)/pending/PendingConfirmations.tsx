"use client";

import { CircleCheckBig, CloudOff } from "lucide-react";

import { ConfirmationRow } from "@/components/domain/ConfirmationRow";
import { TopBar } from "@/components/layout/TopBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { SectionCard } from "@/components/ui/SectionCard";
import { Toast } from "@/components/ui/Toast";
import { useProfessorMoments } from "@/lib/data/useProfessorMoments";

/** Every vouch request waiting for the professor, to confirm or decline (the dashboard shows a few) */
export function PendingConfirmations() {
  const {
    moments, loaded, error, pending, leavingIds, pendingCount,
    onConfirm, onDecline, toast, onDismissToast,
  } = useProfessorMoments();
  // Read live from the list (not the pending copy), so new comments show up on the rows
  const commentCounts = new Map(moments.map((m) => [m.id, m.commentCount]));

  return (
    <>
      <TopBar
        title="Pending Confirmations"
        subtitle="Student moments waiting for your review. Open one to read and reply to comments."
      />

      <SectionCard
        title={
          <>
            Waiting for you
            {pendingCount > 0 && (
              <span
                key={pendingCount}
                className="animate-pop rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning tabular-nums ring-1 ring-white/60 ring-inset motion-reduce:animate-none"
              >
                {pendingCount}
              </span>
            )}
          </>
        }
        className="max-w-3xl animate-rise motion-reduce:animate-none"
      >
        {pending.length > 0 ? (
          <div className="-mb-2 flex flex-col">
            {pending.map((item) => (
              <ConfirmationRow
                key={item.id}
                item={item}
                leaving={leavingIds.includes(item.id)}
                href={`/professor/moments/${item.id}`}
                commentCount={commentCounts.get(item.id)}
                onConfirm={onConfirm}
                onDecline={onDecline}
              />
            ))}
          </div>
        ) : !loaded ? (
          <p className="text-sm text-muted" aria-busy="true">
            Loading moments…
          </p>
        ) : error ? (
          <EmptyState icon={CloudOff} color="amber" title="Couldn't load your requests" description={error} />
        ) : (
          <EmptyState
            icon={CircleCheckBig}
            color="green"
            title="You're all caught up"
            description="No student moments are waiting for your review."
          />
        )}
      </SectionCard>

      {toast && (
        <Toast
          key={toast.id}
          message={toast.message}
          action={toast.undo && { label: "Undo", onClick: toast.undo }}
          onDismiss={onDismissToast}
        />
      )}
    </>
  );
}
