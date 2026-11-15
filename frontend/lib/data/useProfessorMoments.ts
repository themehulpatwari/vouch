"use client";

import { useCurrentUser } from "@/components/auth/AuthGate";
import { usePendingReview } from "@/components/domain/usePendingReview";
import { useMoments } from "@/lib/data/moments";
import type { PendingConfirmation } from "@/lib/types";

/**
 * Live professor data and review actions, independent of any particular screen.
 * The backend scopes records to the signed-in professor. All consumers share the
 * existing moment cache, including optimistic status updates and rollback.
 */
export function useProfessorMoments() {
  const user = useCurrentUser();
  const state = useMoments(user.email, "professor");
  const review = usePendingReview(state.moments, state.loaded);

  return {
    ...state,
    pending: review.pending,
    pendingCount: review.pendingCount,
    leavingIds: review.leavingIds,
    onConfirm: (moment: PendingConfirmation) => review.resolve(moment, "confirm"),
    onDecline: (moment: PendingConfirmation) => review.resolve(moment, "decline"),
    toast: review.toast,
    onDismissToast: review.dismissToast,
  };
}
