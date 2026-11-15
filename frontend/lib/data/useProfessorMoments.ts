"use client";

import { useCurrentUser } from "@/components/auth/AuthGate";
import { usePendingReview } from "@/components/domain/usePendingReview";
import { useMoments } from "@/lib/data/moments";
import type { PendingConfirmation } from "@/lib/types";

/**
 * SCRUM-33 integration: compose the existing account, moment and review hooks
 * into a shared adapter, independent of any particular screen.
 * The existing backend scopes records to the signed-in professor. Consumers
 * share the moment cache, including optimistic status updates and rollback.
 * Exposes pending counts, exit-animation state and review/Undo callbacks.
 * Adds no endpoint or search UI; the new browser lives on the frontend branch.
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
