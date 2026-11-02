import { apiFetch } from "@/lib/api";

/**
 * Where a signed-in professor account stands:
 * - approved: their profile has role "professor"
 * - pending: they sent an approval request (ProfessorApprovalForm) that hasn't been decided
 * - none: neither, so they need to send a request
 */
export type VerificationStatus = "approved" | "pending" | "none";

export type ProfessorVerification = {
  status: VerificationStatus;
  /** When the pending request was sent (ISO timestamp). Only set while pending. */
  submittedAt?: string;
};

type VerificationResponse = { status: unknown; submittedAt?: unknown };

const STATUSES: readonly VerificationStatus[] = ["approved", "pending", "none"];

function verificationPath() {
  return process.env.NEXT_PUBLIC_PROFESSOR_VERIFICATION_PATH ?? "";
}

/** False until the backend lookup exists and NEXT_PUBLIC_PROFESSOR_VERIFICATION_PATH points at it */
export function isVerificationAvailable() {
  return verificationPath() !== "";
}

/** Looks up the signed-in account. The backend reads the email from the access token, never from input. */
export async function getProfessorVerification(): Promise<ProfessorVerification> {
  const path = verificationPath();
  if (!path) throw new Error("Professor verification is not available yet.");
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new Error("The professor verification service is not configured correctly.");
  }

  const body = await apiFetch<VerificationResponse>(path);
  const status = STATUSES.find((s) => s === body?.status);
  if (!status) throw new Error("The professor verification service sent an unexpected response.");

  return status === "pending" && typeof body.submittedAt === "string"
    ? { status, submittedAt: body.submittedAt }
    : { status };
}
