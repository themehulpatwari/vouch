import { afterEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "@/lib/api";
import {
  getProfessorVerification,
  isVerificationAvailable,
} from "@/lib/professor-verification";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("professor verification", () => {
  it("returns false when no verification endpoint is provided", async () => {
    vi.stubEnv("NEXT_PUBLIC_PROFESSOR_VERIFICATION_PATH", "");

    expect(isVerificationAvailable()).toBe(false);

    await expect(getProfessorVerification()).rejects.toThrow(
      "not available yet",
    );

    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("throws an error if the endpoint is an external URL", async () => {
    vi.stubEnv(
      "NEXT_PUBLIC_PROFESSOR_VERIFICATION_PATH",
      "https://example.com/verify",
    );

    await expect(getProfessorVerification()).rejects.toThrow(
      "not configured correctly",
    );

    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("retrieves the current verification information", async () => {
    const endpoint = "/professor/verification";
    const response = {
      status: "pending",
      submittedAt: "2026-11-01T10:30:00Z",
    };

    vi.stubEnv("NEXT_PUBLIC_PROFESSOR_VERIFICATION_PATH", endpoint);
    vi.mocked(apiFetch).mockResolvedValue(response);

    const result = await getProfessorVerification();

    expect(result).toEqual(response);
    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(apiFetch).toHaveBeenCalledWith(endpoint);
  });

  it("throws an error when the server returns an unsupported status", async () => {
    vi.stubEnv(
      "NEXT_PUBLIC_PROFESSOR_VERIFICATION_PATH",
      "/professor/verification",
    );

    vi.mocked(apiFetch).mockResolvedValue({ status: "unknown" });

    await expect(getProfessorVerification()).rejects.toThrow(
      "unexpected response",
    );
  });
});