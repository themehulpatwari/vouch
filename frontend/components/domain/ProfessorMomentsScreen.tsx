"use client";

import { useCurrentUser } from "@/components/auth/AuthGate";
import { ProfessorMomentsBrowser } from "@/components/domain/ProfessorMomentsBrowser";
import { usePendingReview } from "@/components/domain/usePendingReview";
import { useMoments } from "@/lib/data/moments";

type Props = {
  title: string;
  subtitle: string;
  defaultStatus: "pending" | "reviewed";
};

/**
 * SCRUM-33 frontend: connect the new browser to hooks already available on main
 * so this branch can run independently of the integration branch.
 * Pass account-scoped moments, loading/errors and review/Undo actions to the UI.
 * The integration branch provides useProfessorMoments as a separate adapter;
 * adopting that adapter here remains a follow-up when the branches are combined.
 */
export function ProfessorMomentsScreen({ title, subtitle, defaultStatus }: Props) {
  const user = useCurrentUser();
  const { moments, loaded, error } = useMoments(user.email, "professor");
  const { leavingIds, resolve, toast, dismissToast } = usePendingReview(moments, loaded);

  return (
    <ProfessorMomentsBrowser
      title={title}
      subtitle={subtitle}
      defaultStatus={defaultStatus}
      moments={moments}
      loaded={loaded}
      error={error}
      leavingIds={leavingIds}
      onConfirm={(moment) => resolve(moment, "confirm")}
      onDecline={(moment) => resolve(moment, "decline")}
      toast={toast}
      onDismissToast={dismissToast}
    />
  );
}
