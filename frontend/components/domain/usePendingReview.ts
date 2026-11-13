"use client";

import { useRef, useState } from "react";

import { ROW_LEAVE_MS } from "@/components/domain/ConfirmationRow";
import { setMomentStatus } from "@/lib/data/moments";
import { errorMessage } from "@/lib/format";
import type { MomentRecord, PendingConfirmation } from "@/lib/types";

export type ReviewToast = { id: number; message: string; undo?: () => void };

/**
 * A professor's pending vouch requests, for lists of ConfirmationRows: confirming or declining
 * one animates its row out, saves it, and shows a toast with Undo. If saving fails the row comes
 * back. Pass the professor's moments from useMoments.
 */
export function usePendingReview(moments: MomentRecord[], loaded: boolean) {
  // Pending is copied once it loads, because the list animates rows out before removing them
  const [pending, setPending] = useState<PendingConfirmation[]>([]);
  const [seeded, setSeeded] = useState(false);
  if (loaded && !seeded) {
    setSeeded(true);
    setPending(moments.filter((m) => m.status === "pending"));
  }
  const [leavingIds, setLeavingIds] = useState<string[]>([]);
  const [toast, setToast] = useState<ReviewToast | null>(null);
  const removalTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  function resolve(item: PendingConfirmation, action: "confirm" | "decline") {
    const index = pending.findIndex((p) => p.id === item.id);

    // Puts the row back where it was, e.g. on Undo or when saving fails
    function restore() {
      clearTimeout(removalTimers.current.get(item.id));
      removalTimers.current.delete(item.id);
      setPending((list) => {
        const rest = list.filter((p) => p.id !== item.id);
        return [...rest.slice(0, index), item, ...rest.slice(index)];
      });
      setLeavingIds((ids) => ids.filter((id) => id !== item.id));
    }

    function save(status: "confirmed" | "declined" | "pending") {
      setMomentStatus(item.id, status).catch((e: unknown) => {
        if (status !== "pending") restore();
        setToast({ id: Date.now(), message: `Couldn't save: ${errorMessage(e)}` });
      });
    }

    save(action === "confirm" ? "confirmed" : "declined");

    setLeavingIds((ids) => [...ids, item.id]);
    removalTimers.current.set(
      item.id,
      setTimeout(() => {
        removalTimers.current.delete(item.id);
        setPending((list) => list.filter((p) => p.id !== item.id));
        setLeavingIds((ids) => ids.filter((id) => id !== item.id));
      }, ROW_LEAVE_MS),
    );

    setToast({
      id: Date.now(),
      message:
        action === "confirm"
          ? `Confirmed ${item.studentName}'s “${item.title}”`
          : `Declined ${item.studentName}'s “${item.title}”`,
      undo: () => {
        save("pending");
        // Undo can land before the collapse finishes, so restore also stops the pending removal
        restore();
        setToast(null);
      },
    });
  }

  return {
    pending,
    leavingIds,
    /** Pending rows not on their way out */
    pendingCount: pending.length - leavingIds.length,
    resolve,
    toast,
    dismissToast: () => setToast(null),
  };
}
