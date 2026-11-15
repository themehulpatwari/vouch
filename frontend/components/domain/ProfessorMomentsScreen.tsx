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

/** Mount the new UI using the data hooks already available on main. */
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
