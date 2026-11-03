import { cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProfessorVerificationPanel } from "@/components/auth/ProfessorVerificationPanel";
import { checkSession } from "@/lib/auth";
import {
  getProfessorVerification,
  isVerificationAvailable,
} from "@/lib/professor-verification";

const replace = vi.fn();
// Same object every render, like Next's real router (the panel's effect depends on it)
const router = { replace };

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}));

vi.mock("@/lib/auth", () => ({
  checkSession: vi.fn(),
}));

vi.mock("@/lib/professor-verification", () => ({
  getProfessorVerification: vi.fn(),
  isVerificationAvailable: vi.fn(),
}));

vi.mock("@/components/auth/ProfessorApprovalForm", () => ({
  ProfessorApprovalForm: () => <p>Approval form</p>,
}));

const professorSession = {
  status: "ready",
  user: {
    id: "42",
    email: "faculty@umass.edu",
    name: "Test Professor",
  },
} as const;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  vi.mocked(isVerificationAvailable).mockReturnValue(true);
  vi.mocked(checkSession).mockResolvedValue(professorSession);
});

describe("ProfessorVerificationPanel", () => {
  it("displays a message when verification is disabled", async () => {
    vi.mocked(isVerificationAvailable).mockReturnValue(false);

    render(<ProfessorVerificationPanel />);

    expect(
      await screen.findByText("Professor verification isn't on yet"),
    ).toBeTruthy();
    expect(checkSession).not.toHaveBeenCalled();
  });

  it("redirects users who aren't logged in", async () => {
    vi.mocked(checkSession).mockResolvedValue({
      status: "signed-out",
    });

    render(<ProfessorVerificationPanel />);

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/professor/login");
    });

    expect(getProfessorVerification).not.toHaveBeenCalled();
  });

  it("redirects professors after their approval", async () => {
    vi.mocked(getProfessorVerification).mockResolvedValue({
      status: "approved",
    });

    render(<ProfessorVerificationPanel />);

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/professor/dashboard");
    });

    expect(screen.queryByText("Approval form")).toBeNull();
  });

  it("displays the review status for a submitted request", async () => {
    vi.mocked(getProfessorVerification).mockResolvedValue({
      status: "pending",
      submittedAt: "2026-11-01T09:00:00Z",
    });

    render(<ProfessorVerificationPanel />);

    expect(
      await screen.findByText("Your request is being reviewed"),
    ).toBeTruthy();
    expect(screen.getByText("faculty@umass.edu")).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });

  it("renders the approval form for a new professor", async () => {
    vi.mocked(getProfessorVerification).mockResolvedValue({
      status: "none",
    });

    render(<ProfessorVerificationPanel />);

    expect(await screen.findByText("Approval form")).toBeTruthy();
  });

  it("recovers from a failed verification check when retried", async () => {
    vi.mocked(getProfessorVerification)
      .mockRejectedValueOnce(new Error("Server unavailable"))
      .mockResolvedValueOnce({ status: "none" });

    render(<ProfessorVerificationPanel />);

    expect(
      await screen.findByText("Couldn't check your account"),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Try again" }),
    );

    expect(await screen.findByText("Approval form")).toBeTruthy();
  });
});
