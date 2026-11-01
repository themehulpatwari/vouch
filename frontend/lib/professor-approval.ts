import { apiFetch } from "@/lib/api";
import { UNIVERSITY_EMAIL_DOMAIN } from "@/lib/supabase";

export type ProfessorApprovalRequest = {
  full_name: string;
  email: string;
  department: string;
  title: string;
  reason: string;
};

export type ApprovalField = keyof ProfessorApprovalRequest;
export type ApprovalErrors = Partial<Record<ApprovalField, string>>;

export const approvalRequestsAvailable = Boolean(process.env.NEXT_PUBLIC_PROFESSOR_APPROVAL_PATH);

export function validateApprovalRequest(input: ProfessorApprovalRequest): ApprovalErrors {
  const errors: ApprovalErrors = {};
  for (const field of ["full_name", "department", "title"] as const) {
    if (!input[field].trim()) errors[field] = "This field is required.";
    else if (input[field].trim().length > 100) errors[field] = "Use 100 characters or fewer.";
  }
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+$/.test(email) || email.split("@")[1] !== UNIVERSITY_EMAIL_DOMAIN.toLowerCase()) {
    errors.email = `Use your @${UNIVERSITY_EMAIL_DOMAIN} institutional email.`;
  } else if (email.length > 254) errors.email = "Use 254 characters or fewer.";
  if (!input.reason.trim()) errors.reason = "Tell us why you need professor access.";
  else if (input.reason.trim().length > 1000) errors.reason = "Use 1,000 characters or fewer.";
  return errors;
}

/** Set the agreed backend path when SCRUM-18/20 are ready. No requests are simulated. */
export async function submitProfessorApprovalRequest(input: ProfessorApprovalRequest): Promise<void> {
  if (Object.keys(validateApprovalRequest(input)).length > 0) throw new Error("Check the highlighted fields.");
  const path = process.env.NEXT_PUBLIC_PROFESSOR_APPROVAL_PATH;
  if (!path) throw new Error("Approval requests are not available yet. Please try again later.");
  if (!path.startsWith("/") || path.startsWith("//")) throw new Error("The approval request service is not configured correctly.");
  await apiFetch<unknown>(path, {
    method: "POST",
    body: JSON.stringify({
      full_name: input.full_name.trim(),
      email: input.email.trim().toLowerCase(),
      department: input.department.trim(),
      title: input.title.trim(),
      reason: input.reason.trim(),
    }),
  });
}
