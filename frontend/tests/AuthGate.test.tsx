import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AuthGate } from "@/components/auth/AuthGate";
import { checkSession } from "@/lib/auth";
import { getProfessorVerification, isVerificationAvailable } from "@/lib/professor-verification";

const replace = vi.fn();

// Same object every render, like Next's real router (AuthGate's effect depends on it)
const router = { replace };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/auth", () => ({ checkSession: vi.fn(), onSignedOut: () => () => {} }));
vi.mock("@/lib/professor-verification", () => ({
  getProfessorVerification: vi.fn(),
  isVerificationAvailable: vi.fn(() => true),
}));

const professor = { status: "ready", user: { id: "2", email: "prof@umass.edu", name: "Ada Prof" } } as const;

describe("AuthGate", () => {
  it("shows the page when the user is signed in", async () => {
    vi.mocked(checkSession).mockResolvedValue({
      status: "ready",
      user: { id: "1", email: "dat@umass.edu", name: "Dat Nguyen" },
    });

    render(<AuthGate role="student"><p>Dashboard</p></AuthGate>);

    expect(await screen.findByText("Dashboard")).toBeTruthy();
  });

  it("sends the user to the login page when signed out", async () => {
    vi.mocked(checkSession).mockResolvedValue({ status: "signed-out" });

    render(<AuthGate role="student"><p>Dashboard</p></AuthGate>);

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/student/login"));
    expect(screen.queryByText("Dashboard")).toBeNull();
  });

  it("shows professor pages to an approved professor", async () => {
    vi.mocked(checkSession).mockResolvedValue(professor);
    vi.mocked(getProfessorVerification).mockResolvedValue({ status: "approved" });

    render(<AuthGate role="professor"><p>Professor dashboard</p></AuthGate>);

    expect(await screen.findByText("Professor dashboard")).toBeTruthy();
  });

  it.each(["pending", "none"] as const)("sends a %s professor account to /professor/verify", async (status) => {
    replace.mockClear();
    vi.mocked(checkSession).mockResolvedValue(professor);
    vi.mocked(getProfessorVerification).mockResolvedValue({ status });

    render(<AuthGate role="professor"><p>Professor dashboard</p></AuthGate>);

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/professor/verify"));
    expect(screen.queryByText("Professor dashboard")).toBeNull();
  });

  it("skips the professor check when verification is off", async () => {
    vi.mocked(checkSession).mockResolvedValue(professor);
    vi.mocked(isVerificationAvailable).mockReturnValueOnce(false);
    vi.mocked(getProfessorVerification).mockClear();

    render(<AuthGate role="professor"><p>Professor dashboard</p></AuthGate>);

    expect(await screen.findByText("Professor dashboard")).toBeTruthy();
    expect(getProfessorVerification).not.toHaveBeenCalled();
  });
});
