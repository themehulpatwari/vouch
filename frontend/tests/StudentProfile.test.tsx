import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ProfessorStudentProfile } from "@/components/domain/ProfessorStudents";
import { PublicProfileScreen } from "@/components/domain/PublicProfileScreen";
import { StudentProfileScreen } from "@/components/domain/StudentProfileScreen";
import { ApiError, apiFetch } from "@/lib/api";
import { changesFrom, formFrom } from "@/lib/student-profiles";
import type { Profile } from "@/lib/types";

vi.mock("@/components/auth/AuthGate", () => ({
  useCurrentUser: () => ({ id: "1", name: "Dat Nguyen", email: "dat@umass.edu" }),
}));
vi.mock("@/lib/api", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/api")>(),
  apiFetch: vi.fn(),
}));

const TOKEN = "3c9a0000-0000-0000-0000-000000000000";
const PROFILE: Profile = {
  id: "1", role: "student", email: "dat@umass.edu", fullName: "Dat Nguyen", firstName: "Dat",
  avatarUrl: null, major: null, bio: null, graduationDate: null, linkedinUrl: null, githubUrl: null,
  shareToken: TOKEN,
};

const api = vi.mocked(apiFetch);
beforeEach(() => api.mockReset());
afterEach(cleanup);

it("should show an empty student profile from the backend, with a share link", async () => {
  api.mockResolvedValueOnce(PROFILE);
  render(<StudentProfileScreen />);

  expect(await screen.findByText("No bio added yet.")).toBeTruthy();
  expect(screen.getByText("Dat Nguyen")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Edit profile" })).toBeTruthy();
  expect(screen.getByText(`${location.origin}/p/${TOKEN}`)).toBeTruthy();
  expect(api).toHaveBeenCalledWith("/api/profiles/me");
});

it("should send only the changed fields and show what the backend saved", async () => {
  api.mockResolvedValueOnce(PROFILE).mockResolvedValueOnce({
    ...PROFILE, bio: "Computer science student", graduationDate: "2027-05",
    linkedinUrl: "https://www.linkedin.com/in/dat",
  });
  render(<StudentProfileScreen />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit profile" }));
  fireEvent.change(screen.getByLabelText("Bio"), { target: { value: "  Computer science student " } });
  fireEvent.change(screen.getByLabelText("Graduation month"), { target: { value: "05" } });
  fireEvent.change(screen.getByLabelText("Graduation year"), { target: { value: "2027" } });
  fireEvent.change(screen.getByLabelText("LinkedIn"), { target: { value: "linkedin.com/in/dat" } });
  fireEvent.click(screen.getByRole("button", { name: "Save profile" }));

  expect(await screen.findByText("Profile saved.")).toBeTruthy();
  expect(api).toHaveBeenLastCalledWith("/api/profiles/me", {
    method: "PATCH",
    body: JSON.stringify({ bio: "Computer science student", graduationDate: "2027-05", linkedinUrl: "linkedin.com/in/dat" }),
  });
  expect(screen.getByText("Computer science student")).toBeTruthy();
  expect(screen.getByText("May 2027")).toBeTruthy();
  expect(screen.getByRole("link", { name: /LinkedIn/ }).getAttribute("href")).toBe("https://www.linkedin.com/in/dat");
});

it("should show the backend's message when a save is refused", async () => {
  api.mockResolvedValueOnce(PROFILE)
    .mockRejectedValueOnce(new ApiError(400, "Enter a GitHub link, like https://github.com/your-name."));
  render(<StudentProfileScreen />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit profile" }));
  fireEvent.change(screen.getByLabelText("GitHub"), { target: { value: "gitlab.com/dat" } });
  fireEvent.click(screen.getByRole("button", { name: "Save profile" }));

  expect(await screen.findByText("Enter a GitHub link, like https://github.com/your-name.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Save profile" })).toBeTruthy();
});

it("should discard changes when cancel is clicked", async () => {
  api.mockResolvedValueOnce(PROFILE);
  render(<StudentProfileScreen />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit profile" }));
  fireEvent.change(screen.getByLabelText("Bio"), { target: { value: "Unsaved bio" } });
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

  expect(screen.queryByText("Unsaved bio")).toBeNull();
  expect(screen.getByText("No bio added yet.")).toBeTruthy();
  expect(api).toHaveBeenCalledTimes(1);
});

it("should let professors view a student's profile and confirmed moments without editing", async () => {
  api.mockResolvedValueOnce({
    fullName: "Dat Nguyen", email: "dat@umass.edu", bio: "I enjoy building apps.",
    moments: [{ id: "m2", title: "Office hours", type: "discussion", courseCode: "CS 377", date: "2026-09-12", professorName: "Other Prof" }],
  });
  render(<ProfessorStudentProfile email="Dat%40umass.edu" />);

  expect(await screen.findByText("I enjoy building apps.")).toBeTruthy();
  expect(screen.getByText("dat@umass.edu")).toBeTruthy();
  expect(screen.getByText("Confirmed moments (1)")).toBeTruthy();
  expect(screen.getByText("Office hours")).toBeTruthy();
  expect(screen.getByText(/Confirmed by Other Prof/)).toBeTruthy();
  expect(api).toHaveBeenCalledWith("/api/profiles/students/dat%40umass.edu");
  expect(screen.queryByRole("button", { name: "Edit profile" })).toBeNull();
});

it("should tell professors when a student hasn't sent them a moment", async () => {
  api.mockRejectedValueOnce(new ApiError(404, "Student not found"));
  render(<ProfessorStudentProfile email="someone@umass.edu" />);
  expect(await screen.findByText("Student not found")).toBeTruthy();
});

it("should show the public page with confirmed moments and no email", async () => {
  api.mockResolvedValueOnce({
    fullName: "Dat Nguyen", major: "Computer Science",
    moments: [{ id: "m1", title: "Demo day", type: "presentation", courseCode: "CS 320", date: "2026-10-01", professorName: "Marius Minea" }],
  });
  render(<PublicProfileScreen shareToken={TOKEN} />);

  expect(await screen.findByText("Demo day")).toBeTruthy();
  expect(screen.getByText("Computer Science")).toBeTruthy();
  expect(screen.getByText(/Confirmed by Marius Minea/)).toBeTruthy();
  expect(screen.queryByText(/umass\.edu/)).toBeNull();
  expect(api).toHaveBeenCalledWith(`/api/profiles/public/${TOKEN}`);
});

it("should say so when a share link doesn't match a student", async () => {
  api.mockRejectedValueOnce(new ApiError(404, "Profile not found"));
  render(<PublicProfileScreen shareToken="nope" />);
  expect(await screen.findByText("Profile not found")).toBeTruthy();
});

it("should only include changed fields, clearing emptied ones", () => {
  const profile = { ...PROFILE, major: "CS", bio: "Hi" };
  const form = { ...formFrom(profile), major: " CS ", bio: "", githubUrl: "github.com/dat" };
  expect(changesFrom(profile, form)).toEqual({ bio: null, githubUrl: "github.com/dat" });
});
