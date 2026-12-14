// Files attached to a moment, stored by the backend (backend/routes/attachments.py, docs in
// backend/docs/attachments.md). The student and the moment's professor can see them; only the
// student can add or remove them, and only while the moment is pending.

import { apiFetch } from "@/lib/api";
import type { AttachmentRecord, MomentStatus } from "@/lib/types";

/** Same limits as the backend (MAX_BYTES, MAX_PER_MOMENT, EXTENSIONS). 4 MB fits under Vercel's 4.5 MB request limit. */
export const ATTACHMENT_MAX_MB = 4;
export const ATTACHMENT_MAX_BYTES = ATTACHMENT_MAX_MB * 1024 * 1024;
export const ATTACHMENT_MAX_PER_MOMENT = 5;
export const ATTACHMENT_TYPES = ["image/png", "image/jpeg", "video/mp4", "application/pdf"] as const;
/** For <input type="file" accept>, so the picker only offers files the backend takes */
export const ATTACHMENT_ACCEPT = "image/png,image/jpeg,video/mp4,application/pdf,.png,.jpg,.jpeg,.mp4,.pdf";
export const ATTACHMENT_HINT = `PNG, JPEG, MP4 or PDF, up to ${ATTACHMENT_MAX_MB} MB each, ${ATTACHMENT_MAX_PER_MOMENT} per moment.`;

/** Signed links last an hour; past this, list again before the shown ones stop working */
export const ATTACHMENT_URL_REFRESH_MS = 45 * 60 * 1000;

/** The student can change attachments until the professor responds */
export const canChangeAttachments = (status: MomentStatus) => status === "pending";

/**
 * Why the backend would turn this file down, or null if it looks fine. The backend reads the
 * real type from the file's bytes; this only saves a pointless upload of an obvious mismatch.
 */
export function attachmentProblem(file: File): string | null {
  if (file.size === 0) return `${file.name} is empty.`;
  if (file.size > ATTACHMENT_MAX_BYTES) return `${file.name} is too large (${ATTACHMENT_MAX_MB} MB max).`;
  // Some browsers leave the type blank; let the backend decide those
  if (file.type && !(ATTACHMENT_TYPES as readonly string[]).includes(file.type)) {
    return `${file.name} isn't a PNG, JPEG, MP4 or PDF.`;
  }
  return null;
}

/** 183204 → "179 KB", 5242880 → "5.0 MB" */
export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const attachmentsPath = (momentId: string) => `/api/moments/${encodeURIComponent(momentId)}/attachments`;

/** The moment's attachments, oldest first, each with a fresh signed URL */
export function getAttachments(momentId: string) {
  return apiFetch<AttachmentRecord[]>(attachmentsPath(momentId));
}

/** Uploads one file to the moment and returns the new attachment */
export function uploadAttachment(momentId: string, file: File) {
  const body = new FormData();
  body.append("file", file);
  return apiFetch<AttachmentRecord>(attachmentsPath(momentId), { method: "POST", body });
}

/** Removes an attachment and its file */
export async function deleteAttachment(momentId: string, attachmentId: string) {
  await apiFetch<null>(`${attachmentsPath(momentId)}/${encodeURIComponent(attachmentId)}`, { method: "DELETE" });
}

/**
 * Uploads files one at a time (so the 5-file limit is checked in order) and reports which
 * went up and which didn't, with the reason. One failure doesn't stop the rest.
 */
export async function uploadAttachments(
  momentId: string,
  files: File[],
  onUploaded?: (attachment: AttachmentRecord) => void,
) {
  const uploaded: AttachmentRecord[] = [];
  const failed: { file: File; reason: string }[] = [];
  for (const file of files) {
    try {
      const attachment = await uploadAttachment(momentId, file);
      uploaded.push(attachment);
      onUploaded?.(attachment);
    } catch (error) {
      failed.push({ file, reason: error instanceof Error ? error.message : String(error) });
    }
  }
  return { uploaded, failed };
}
