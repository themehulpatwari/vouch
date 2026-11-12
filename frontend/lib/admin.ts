// Admin review of professor access requests (backend/docs/approvals.md). The backend
// returns 403 unless the caller's profile has is_admin = true.

import { apiFetch } from "@/lib/api";

/** A row from professor_approvals, as GET /approvals/pending returns it */
export type PendingApproval = {
  id: string;
  full_name: string;
  email: string;
  department: string;
  title: string;
  reason: string;
  /** ISO timestamp */
  created_at: string;
};

/** GET /approvals/pending: everyone waiting for review, oldest first */
export async function getPendingApprovals() {
  const { pending } = await apiFetch<{ pending: PendingApproval[] }>("/approvals/pending");
  return pending;
}

/** POST /approvals/{id}/approve or /reject. 409 if someone already reviewed it. */
export async function reviewApproval(id: string, action: "approve" | "reject") {
  await apiFetch<unknown>(`/approvals/${id}/${action}`, { method: "POST" });
}
