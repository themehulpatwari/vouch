"use client";

import { useEffect, useRef, useState } from "react";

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
  const [leavingIds, setLeavingIds] = useState<string[]>([]);
  const [toast, setToast] = useState<ReviewToast | null>(null);
  const removalTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  // Derive the rows from the live list. A reviewed row can finish its animation
  // while it is still in that list, and a deleted moment disappears when the list refreshes.
  const pending = loaded ? moments.filter((moment) => moment.status === "pending" || leavingIds.includes(moment.id)) : [];

  useEffect(() => {
    const timers = removalTimers.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  function resolve(item: PendingConfirmation, action: "confirm" | "decline") {
    function finishLeaving() {
      clearTimeout(removalTimers.current.get(item.id));
      removalTimers.current.delete(item.id);
      setLeavingIds((ids) => ids.filter((id) => id !== item.id));
    }

    function save(status: "confirmed" | "declined" | "pending") {
      setMomentStatus(item.id, status).catch((e: unknown) => {
        if (status !== "pending") finishLeaving();
        setToast({ id: Date.now(), message: `Couldn't save: ${errorMessage(e)}` });
      });
    }

    save(action === "confirm" ? "confirmed" : "declined");

    clearTimeout(removalTimers.current.get(item.id));
    setLeavingIds((ids) => ids.includes(item.id) ? ids : [...ids, item.id]);
    removalTimers.current.set(item.id, setTimeout(finishLeaving, ROW_LEAVE_MS));

    setToast({
      id: Date.now(),
      message:
        action === "confirm"
          ? `Confirmed ${item.studentName}'s “${item.title}”`
          : `Declined ${item.studentName}'s “${item.title}”`,
      undo: () => {
        save("pending");
        finishLeaving();
        setToast(null);
      },
    });
  }

  return {
    pending,
    leavingIds,
    /** Pending rows not on their way out */
    pendingCount: pending.filter((moment) => !leavingIds.includes(moment.id)).length,
    resolve,
    toast,
    dismissToast: () => setToast(null),
  };
}
