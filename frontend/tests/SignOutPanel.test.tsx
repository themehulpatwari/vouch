import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SignOutPanel } from "@/components/auth/SignOutPanel";
import { signOut } from "@/lib/auth";

vi.mock("@/lib/auth", () => ({ signOut: vi.fn().mockResolvedValue(undefined) }));

describe("SignOutPanel", () => {
  it("signs the user out and links back to the login page", async () => {
    render(<SignOutPanel role="student" />);

    expect(await screen.findByText("You're signed out")).toBeTruthy();
    expect(signOut).toHaveBeenCalled();
    expect(screen.getByText("Sign in again").getAttribute("href")).toBe("/student/login");
  });
});
