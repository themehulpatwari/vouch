import { afterEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "@/lib/api";
import { submitProfessorApprovalRequest, validateApprovalRequest } from "@/lib/professor-approval";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

const request = {
  full_name: " Example Professor ", email: " PROFESSOR@UMASS.EDU ",
  department: " Computer Science ", title: " Assistant Professor ", reason: " Support my students. ",
};

describe("professor approval adapter", () => {
  it("should normalize the payload and uses the configured backend path", async () => {
    vi.stubEnv("NEXT_PUBLIC_PROFESSOR_APPROVAL_PATH", "/test-approval");
    await submitProfessorApprovalRequest(request);
    expect(apiFetch).toHaveBeenCalledWith("/test-approval", {
      method: "POST",
      body: JSON.stringify({ full_name: "Example Professor", email: "professor@umass.edu", department: "Computer Science", title: "Assistant Professor", reason: "Support my students." }),
    });
  });

  it("should not pretend to submit when integration is unavailable", async () => {
    vi.stubEnv("NEXT_PUBLIC_PROFESSOR_APPROVAL_PATH", "");
    await expect(submitProfessorApprovalRequest(request)).rejects.toThrow("not available yet");
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("should reject whitespace, invalid domain lookalikes, or overly long input", () => {
    expect(validateApprovalRequest({ ...request, full_name: "  ", email: "professor@umass.edu.example.com", reason: "x".repeat(1001) })).toEqual({
      full_name: "This field is required.", email: "Use your @umass.edu institutional email.", reason: "Use 1,000 characters or fewer.",
    });
  });

  it("should not accept an external service URL", async () => {
    vi.stubEnv("NEXT_PUBLIC_PROFESSOR_APPROVAL_PATH", "//example.com");
    await expect(submitProfessorApprovalRequest(request)).rejects.toThrow("not configured correctly");
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
