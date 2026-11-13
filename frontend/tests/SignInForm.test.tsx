import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SignInForm } from "@/components/auth/SignInForm";
import { getSessionEmail, signInWithGoogle, signOut } from "@/lib/auth";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
vi.mock("@/lib/auth", () => ({
  getSessionEmail: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOut: vi.fn(),
}));

beforeEach(() => {
  // Signed out unless a test says otherwise
  vi.mocked(getSessionEmail).mockResolvedValue(null);
});

describe("SignInForm", () => {
  it("only shows the Google sign in button", () => {
    render(<SignInForm role="student" />);

    expect(screen.getByText("Continue with Google")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("signs in with Google when the button is clicked", () => {
    render(<SignInForm role="student" />);

    fireEvent.click(screen.getByText("Continue with Google"));

    expect(signInWithGoogle).toHaveBeenCalledWith("student");
  });

  // The bug these cover: the login page used to redirect any existing session straight to the
  // dashboard, so trying a second (unapproved) account silently kept you signed in as the first one.
  describe("when the browser is already signed in", () => {
    beforeEach(() => {
      // Mock: pretend Supabase already has a session in localStorage for this email.
      // getSessionEmail is mocked (vi.mock above), so no real Supabase call happens.
      vi.mocked(getSessionEmail).mockResolvedValue("approved@umass.edu");
    });

    it("says which account is signed in instead of skipping to the dashboard", async () => {
      // Arrange + Act: render the professor login page
      render(<SignInForm role="professor" />);

      // Assert: findByText waits for the async getSessionEmail() to resolve and re-render
      expect(await screen.findByText("approved@umass.edu")).toBeTruthy();
      // "Continue" is a link to the role's dashboard, so the user chooses to go there
      expect(screen.getByText("Continue to dashboard").getAttribute("href")).toBe("/professor/dashboard");
      // The Google button is hidden until they choose to switch accounts
      expect(screen.queryByText("Continue with Google")).toBeNull();
    });

    it("signs out and shows the Google button when they choose a different account", async () => {
      // Arrange: signOut succeeds (resolves with nothing, like the real helper)
      vi.mocked(signOut).mockResolvedValue(undefined);
      render(<SignInForm role="professor" />);

      // Act: wait for the prompt, then click "Use a different account"
      fireEvent.click(await screen.findByText("Use a different account"));

      // Assert: the old session was signed out, and the normal sign-in panel is back
      // (findByText waits for the state update after the awaited signOut())
      expect(await screen.findByText("Continue with Google")).toBeTruthy();
      expect(signOut).toHaveBeenCalled();
    });

    it("keeps the prompt and shows the error when signing out fails", async () => {
      // Arrange: signOut rejects, like it would on a network error
      vi.mocked(signOut).mockRejectedValue(new Error("Network down"));
      render(<SignInForm role="professor" />);

      // Act
      fireEvent.click(await screen.findByText("Use a different account"));

      // Assert: the error is shown and the user is still on the prompt (still signed in)
      expect(await screen.findByText("Network down")).toBeTruthy();
      expect(screen.getByText("approved@umass.edu")).toBeTruthy();
    });
  });
});
