import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SignInForm } from "@/components/auth/SignInForm";
import { signInWithGoogle } from "@/lib/auth";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
vi.mock("@/lib/auth", () => ({
  hasSession: vi.fn().mockResolvedValue(false),
  signInWithGoogle: vi.fn(),
}));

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
});
