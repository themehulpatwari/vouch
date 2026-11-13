"use client";

import { MessageSquare, Send } from "lucide-react";
import { type FormEvent, type KeyboardEvent, useEffect, useState } from "react";

import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { Textarea } from "@/components/ui/Input";
import { SectionCard } from "@/components/ui/SectionCard";
import { setCommentCount } from "@/lib/data/moments";
import { errorMessage } from "@/lib/format";
import { addComment, COMMENT_MAX_LENGTH, getComments } from "@/lib/moment-comments";
import type { CommentRecord } from "@/lib/types";

// Local time: comments are only rendered in the browser, after they load
const timeFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const ROLE_LABELS = { student: "Student", professor: "Professor" } as const;

/** How often an open thread checks for new comments, while the tab is visible */
const REFRESH_MS = 3_000;

type CommentThreadProps = {
  momentId: string;
  /** The signed-in user's email, to mark their own comments "You" */
  currentEmail: string;
  className?: string;
};

/** A moment's comment thread between its student and professor, with a box to add one */
export function CommentThread({ momentId, currentEmail, className }: CommentThreadProps) {
  const [comments, setComments] = useState<CommentRecord[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    function load(refresh: boolean) {
      getComments(momentId)
        .then((loaded) => {
          if (cancelled) return;
          setComments((current) => {
            const ids = new Set(loaded.map((c) => c.id));
            // Keep any comment posted while this was loading, so it doesn't blink out
            const posted = (current ?? []).filter((c) => !ids.has(c.id));
            // Nothing new: keep the same list, so a quiet refresh doesn't re-render
            if (current && posted.length === 0 && current.length === loaded.length) return current;
            return [...loaded, ...posted];
          });
          // The other side may have commented since the moments list loaded
          setCommentCount(momentId, loaded.length);
        })
        .catch((error: unknown) => {
          // A failed refresh keeps the comments already shown
          if (!cancelled && !refresh) setLoadError(errorMessage(error));
        });
    }

    load(false);
    // While both people have the moment open, each sees the other's replies within a few
    // seconds. Skipped while the tab is hidden, and caught up as soon as it's back.
    const visible = () => document.visibilityState === "visible";
    const timer = setInterval(() => {
      if (visible()) load(true);
    }, REFRESH_MS);
    const onVisible = () => {
      if (visible()) load(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [momentId, attempt]);

  const body = draft.trim();
  const canPost = body.length > 0 && body.length <= COMMENT_MAX_LENGTH && !posting;

  async function post(event?: FormEvent) {
    event?.preventDefault();
    if (!canPost) return;
    setPosting(true);
    setPostError(null);
    try {
      const comment = await addComment(momentId, body);
      const next = [...(comments ?? []), comment];
      setComments(next);
      setCommentCount(momentId, next.length);
      setDraft("");
    } catch (error) {
      // Keep the draft so nothing typed is lost
      setPostError(errorMessage(error));
    } finally {
      setPosting(false);
    }
  }

  // Ctrl/⌘ + Enter posts, plain Enter adds a new line
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) void post();
  }

  return (
    <SectionCard
      title={
        <>
          <MessageSquare size={16} strokeWidth={1.75} aria-hidden className="text-accent" />
          Comments
          {comments && comments.length > 0 && (
            <span className="text-sm font-normal text-muted">{comments.length}</span>
          )}
        </>
      }
      className={className}
    >
      {loadError ? (
        <div className="mb-5 flex flex-col gap-3">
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
      ) : comments === null ? (
        <p className="mb-5 text-sm text-muted" aria-busy="true">
          Loading comments…
        </p>
      ) : comments.length === 0 ? (
        <p className="mb-5 text-sm text-muted">No comments yet. Start the conversation below.</p>
      ) : (
        <ol className="mb-5 flex flex-col gap-2">
          {comments.map((comment) => (
            <CommentItem key={comment.id} comment={comment} mine={comment.authorEmail === currentEmail} />
          ))}
        </ol>
      )}

      <form onSubmit={post} className="flex flex-col gap-3">
        <Textarea
          label="Add a comment"
          placeholder="Write a comment…"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          maxLength={COMMENT_MAX_LENGTH}
          disabled={posting}
          hint={`${draft.length}/${COMMENT_MAX_LENGTH} · Comments can't be edited or deleted after posting.`}
          className="min-h-24"
        />
        {postError && <FormMessage tone="error">{postError}</FormMessage>}
        <Button type="submit" className="self-end" disabled={!canPost}>
          <Send strokeWidth={2} aria-hidden />
          {posting ? "Posting…" : "Post comment"}
        </Button>
      </form>
    </SectionCard>
  );
}

function CommentItem({ comment, mine }: { comment: CommentRecord; mine: boolean }) {
  // Author fields are missing only if their account was deleted
  const name = comment.authorName ?? "Deleted account";

  return (
    <li className="flex gap-3 rounded-row border border-glass-border bg-glass-subtle p-3.5">
      <Avatar name={name} size="sm" className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-medium text-fg">{mine ? "You" : name}</span>
          {comment.authorRole && (
            <span className="rounded-full bg-glass-strong px-2 py-0.5 text-[11px] font-medium text-fg-secondary">
              {ROLE_LABELS[comment.authorRole]}
            </span>
          )}
          <time dateTime={comment.createdAt} className="text-xs text-muted">
            {timeFormat.format(new Date(comment.createdAt))}
          </time>
        </div>
        <p className="mt-1 text-sm whitespace-pre-wrap text-fg-secondary [overflow-wrap:anywhere]">
          {comment.body}
        </p>
      </div>
    </li>
  );
}
