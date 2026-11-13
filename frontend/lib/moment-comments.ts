// Comments on a moment, stored by the backend (backend/routes/comments.py, docs in
// backend/docs/comments.md). Only the moment's student and its professor can read or add them.

import { apiFetch } from "@/lib/api";
import type { CommentRecord } from "@/lib/types";

/** Same limit as the backend (and the moment_comments_body_check constraint) */
export const COMMENT_MAX_LENGTH = 1000;

const commentsPath = (momentId: string) => `/api/moments/${encodeURIComponent(momentId)}/comments`;

/** The moment's comments, oldest first */
export function getComments(momentId: string) {
  return apiFetch<CommentRecord[]>(commentsPath(momentId));
}

/** Adds a comment from the signed-in user and returns it */
export function addComment(momentId: string, body: string) {
  return apiFetch<CommentRecord>(commentsPath(momentId), {
    method: "POST",
    body: JSON.stringify({ body: body.trim() }),
  });
}
