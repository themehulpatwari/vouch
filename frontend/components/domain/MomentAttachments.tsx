"use client";

import { ExternalLink, FileText, Paperclip, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { AttachFilesButton } from "@/components/domain/AttachFilesButton";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { SectionCard } from "@/components/ui/SectionCard";
import { errorMessage } from "@/lib/format";
import {
  ATTACHMENT_HINT,
  ATTACHMENT_MAX_PER_MOMENT,
  ATTACHMENT_URL_REFRESH_MS,
  attachmentProblem,
  canChangeAttachments,
  deleteAttachment,
  formatBytes,
  getAttachments,
  uploadAttachments,
} from "@/lib/moment-attachments";
import type { AttachmentRecord, MomentStatus } from "@/lib/types";

type MomentAttachmentsProps = {
  momentId: string;
  status: MomentStatus;
  /** True for the student who logged the moment: they can add and remove files while it's pending */
  editable: boolean;
  /** Who the moment is waiting on, for the "locked" note, e.g. "Prof. Minea" */
  reviewer?: string;
  className?: string;
};

/** A moment's photos, videos and PDFs. Both sides can view them; the student can change them until the professor responds. */
export function MomentAttachments({ momentId, status, editable, reviewer = "your professor", className }: MomentAttachmentsProps) {
  const [attachments, setAttachments] = useState<AttachmentRecord[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const loadedAt = useRef(0);

  const canChange = editable && canChangeAttachments(status);
  const busy = uploading !== null || removing !== null;
  const count = attachments?.length ?? 0;
  const slotsLeft = ATTACHMENT_MAX_PER_MOMENT - count;

  useEffect(() => {
    let cancelled = false;

    function load(refresh: boolean) {
      getAttachments(momentId)
        .then((loaded) => {
          if (cancelled) return;
          loadedAt.current = Date.now();
          setAttachments(loaded);
          setLoadError(null);
        })
        .catch((error: unknown) => {
          // A failed refresh keeps what's already shown
          if (!cancelled && !refresh) setLoadError(errorMessage(error));
        });
    }

    load(false);
    // The links expire after an hour, so a tab left open picks up fresh ones when it comes back
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - loadedAt.current > ATTACHMENT_URL_REFRESH_MS) {
        load(true);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
    // Status is a dependency so a moment sent back to pending (or just confirmed) reloads
  }, [momentId, attempt, status]);

  async function add(files: File[]) {
    const messages: string[] = [];
    const ok = files.filter((file) => {
      const problem = attachmentProblem(file);
      if (problem) messages.push(problem);
      return !problem;
    });
    if (ok.length > slotsLeft) {
      messages.push(
        slotsLeft === 0
          ? `A moment can have at most ${ATTACHMENT_MAX_PER_MOMENT} attachments.`
          : `Only ${slotsLeft} more can be attached, so ${ok.slice(slotsLeft).map((f) => f.name).join(", ")} ${ok.length - slotsLeft === 1 ? "was" : "were"} left out.`,
      );
    }
    const toUpload = ok.slice(0, Math.max(slotsLeft, 0));
    setProblems(messages);
    if (toUpload.length === 0) return;

    setUploading({ done: 0, total: toUpload.length });
    const { failed } = await uploadAttachments(momentId, toUpload, (attachment) => {
      setAttachments((current) => [...(current ?? []), attachment]);
      setUploading((u) => u && { ...u, done: u.done + 1 });
    });
    setUploading(null);
    if (failed.length > 0) setProblems([...messages, ...failed.map(({ file, reason }) => `${file.name}: ${reason}`)]);
  }

  async function remove(attachment: AttachmentRecord) {
    setRemoving(attachment.id);
    setProblems([]);
    try {
      await deleteAttachment(momentId, attachment.id);
      setAttachments((current) => (current ?? []).filter((a) => a.id !== attachment.id));
    } catch (error) {
      setProblems([`Couldn't remove ${attachment.fileName}: ${errorMessage(error)}`]);
    }
    setRemoving(null);
  }

  return (
    <SectionCard
      title={
        <>
          <Paperclip size={16} strokeWidth={1.75} aria-hidden className="text-accent" />
          Attachments
          {count > 0 && <span className="text-sm font-normal text-muted">{count}</span>}
        </>
      }
      action={
        canChange && attachments !== null && slotsLeft > 0 ? (
          <AttachFilesButton onPick={add} disabled={busy}>
            {uploading ? `Uploading ${Math.min(uploading.done + 1, uploading.total)} of ${uploading.total}…` : "Add files"}
          </AttachFilesButton>
        ) : undefined
      }
      className={className}
    >
      {loadError ? (
        <div className="flex flex-col gap-3">
          <FormMessage tone="error">{loadError}</FormMessage>
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() => {
              setLoadError(null);
              setAttempt((a) => a + 1);
            }}
          >
            Try again
          </Button>
        </div>
      ) : attachments === null ? (
        <p className="text-sm text-muted" aria-busy="true">
          Loading attachments…
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {attachments.length === 0 ? (
            <p className="text-sm text-muted">
              {canChange
                ? "Add a photo, short video or PDF to help your professor remember this moment."
                : "No files attached."}
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {attachments.map((attachment) => (
                <AttachmentTile
                  key={attachment.id}
                  attachment={attachment}
                  onRemove={canChange ? () => void remove(attachment) : undefined}
                  removing={removing === attachment.id}
                  disabled={busy}
                />
              ))}
            </ul>
          )}

          {problems.map((problem) => (
            <FormMessage key={problem} tone="error">
              {problem}
            </FormMessage>
          ))}

          {canChange ? (
            <p className="text-xs text-muted">{ATTACHMENT_HINT}</p>
          ) : (
            editable && (
              <p className="text-xs text-muted">
                Attachments are locked now that {reviewer} has responded. Editing the moment sends it back for
                approval and unlocks them.
              </p>
            )
          )}
        </div>
      )}
    </SectionCard>
  );
}

type AttachmentTileProps = {
  attachment: AttachmentRecord;
  onRemove?: () => void;
  removing: boolean;
  disabled: boolean;
};

function AttachmentTile({ attachment, onRemove, removing, disabled }: AttachmentTileProps) {
  const { url, fileName, mimeType, sizeBytes } = attachment;
  const isVideo = mimeType === "video/mp4";
  const isPdf = mimeType === "application/pdf";

  return (
    <li className="group relative overflow-hidden rounded-row border border-glass-border bg-glass-subtle">
      <div className="relative aspect-4/3 bg-glass-strong">
        {!url ? (
          <div className="flex size-full items-center justify-center text-xs text-muted">Unavailable</div>
        ) : isPdf ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${fileName}`}
            className="flex size-full flex-col items-center justify-center gap-1.5 text-muted transition-colors duration-300 ease-smooth hover:text-accent motion-reduce:transition-none"
          >
            <FileText size={28} strokeWidth={1.75} aria-hidden />
            <span className="text-xs font-medium">PDF</span>
          </a>
        ) : isVideo ? (
          // Plays inline; preload only the first frame and length
          <video src={url} controls preload="metadata" className="size-full object-cover" aria-label={fileName} />
        ) : (
          // Signed links expire hourly, so they skip the image optimizer (it would cache them)
          <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${fileName}`}>
            <Image src={url} alt={fileName} fill unoptimized sizes="200px" className="object-cover" />
          </a>
        )}

        {onRemove && (
          <Button
            variant="outline"
            size="icon"
            className="absolute top-1.5 right-1.5 z-10 size-7"
            onClick={onRemove}
            disabled={disabled}
            aria-label={`Remove ${fileName}`}
          >
            <X strokeWidth={2} aria-hidden />
          </Button>
        )}
      </div>

      <div className="flex items-center gap-1.5 px-2.5 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-fg" title={fileName}>
            {fileName}
          </p>
          <p className="text-[11px] text-muted tabular-nums">{removing ? "Removing…" : formatBytes(sizeBytes)}</p>
        </div>
        {url && (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 rounded-control p-1 text-muted transition-colors duration-300 ease-smooth hover:bg-glass-strong hover:text-fg motion-reduce:transition-none"
            aria-label={`Open ${fileName} in a new tab`}
          >
            <ExternalLink size={14} strokeWidth={1.75} aria-hidden />
          </a>
        )}
      </div>
    </li>
  );
}
