import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ProfessorStudentProfile } from "@/components/domain/ProfessorStudents";
import { StudentProfileScreen } from "@/components/domain/StudentProfileScreen";

vi.mock("@/components/auth/AuthGate", () => ({
  useCurrentUser: () => ({ id: "1", name: "Dat Nguyen", email: "dat@umass.edu" }),
}));
vi.mock("@/lib/data/moments", () => ({
  useMoments: () => ({
    loaded: true,
    error: null,
    moments: [{ studentName: "Dat Nguyen", studentEmail: "dat@umass.edu" }],
  }),
}));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it("should show an empty student profile", () => {
  render(<StudentProfileScreen />);

  expect(screen.getByText("Dat Nguyen")).toBeTruthy();
  expect(screen.getByText("No bio added yet.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Edit profile" })).toBeTruthy();
});

it("should save the bio, graduation date, and links after reloading", () => {
  const view = render(<StudentProfileScreen />);
  fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));
  fireEvent.change(screen.getByLabelText("Bio"), { target: { value: "Computer science student" } });
  fireEvent.change(screen.getByLabelText("Expected graduation"), { target: { value: "2027-05" } });
  fireEvent.change(screen.getByLabelText("LinkedIn"), { target: { value: "https://www.linkedin.com/in/dat" } });
  fireEvent.change(screen.getByLabelText("GitHub"), { target: { value: "https://github.com/dat" } });
  fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
  expect(screen.getByText("Profile saved in this browser.")).toBeTruthy();

  view.unmount();
  render(<StudentProfileScreen />);
  expect(screen.getByText("Computer science student")).toBeTruthy();
  expect(screen.getByText("May 2027")).toBeTruthy();
  expect(screen.getByRole("link", { name: /LinkedIn/ }).getAttribute("href")).toBe("https://www.linkedin.com/in/dat");
  expect(screen.getByRole("link", { name: /GitHub/ }).getAttribute("href")).toBe("https://github.com/dat");
});

it("should discard changes when cancel is clicked", () => {
  render(<StudentProfileScreen />);
  fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));
  fireEvent.change(screen.getByLabelText("Bio"), { target: { value: "Unsaved bio" } });
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

  expect(screen.queryByText("Unsaved bio")).toBeNull();
  expect(screen.getByText("No bio added yet.")).toBeTruthy();
});

it("should let professors view a saved student profile without editing", () => {
  const view = render(<StudentProfileScreen />);
  fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));
  fireEvent.change(screen.getByLabelText("Bio"), { target: { value: "I enjoy building apps." } });
  fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
  view.unmount();

  render(<ProfessorStudentProfile email="dat@umass.edu" />);
  expect(screen.getByText("I enjoy building apps.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Edit profile" })).toBeNull();
});
