"use client";

import { Check, CircleX } from "lucide-react";
import { useState } from "react";

import type { ReviewToast } from "@/components/domain/usePendingReview";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { setMomentStatus } from "@/lib/data/moments";
import { errorMessage } from "@/lib/format";
import type { MomentRecord, MomentStatus } from "@/lib/types";

/**
 * The professor's Confirm / Decline buttons on a moment's page. A pending moment gets both; a
 * declined one can still be confirmed (say, after the student explains in the comments); a
 * confirmed one has no buttons. Each change shows a toast with Undo.
 */
export function MomentReview({ moment }: { moment: MomentRecord }) {
  const [toast, setToast] = useState<ReviewToast | null>(null);
  const subject = `${moment.studentName}'s “${moment.title}”`;

  // setMomentStatus updates the cached moment right away (so the badge changes), and rolls
  // it back and throws if the backend refuses
  function save(status: MomentStatus) {
    setMomentStatus(moment.id, status).catch((e: unknown) => {
      setToast({ id: Date.now(), message: `Couldn't save: ${errorMessage(e)}` });
    });
  }

  function change(status: "confirmed" | "declined") {
    const before = moment.status;
    save(status);
    setToast({
      id: Date.now(),
      message: `${status === "confirmed" ? "Confirmed" : "Declined"} ${subject}`,
      undo: () => {
        save(before);
        setToast(null);
      },
    });
  }

  return (
    <>
      {moment.status !== "confirmed" && (
        <div className="mt-5 flex flex-col gap-3">
          {moment.status === "declined" && (
            <p className="text-xs text-muted">You declined this. You can still confirm it.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="success" onClick={() => change("confirmed")} aria-label={`Confirm ${subject}`}>
              <Check strokeWidth={2} aria-hidden />
              Confirm
            </Button>
            {moment.status === "pending" && (
              <Button variant="outline" onClick={() => change("declined")} aria-label={`Decline ${subject}`}>
                <CircleX strokeWidth={1.75} aria-hidden />
                Decline
              </Button>
            )}
          </div>
        </div>
      )}

      {toast && (
        <Toast
          key={toast.id}
          message={toast.message}
          action={toast.undo && { label: "Undo", onClick: toast.undo }}
          onDismiss={() => setToast(null)}
        />
      )}
    </>
  );
}
