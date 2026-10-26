import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AuthGate } from "@/components/auth/AuthGate";
import { checkSession } from "@/lib/auth";

const replace = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/lib/auth", () => ({ checkSession: vi.fn(), onSignedOut: () => () => {} }));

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
});
