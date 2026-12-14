import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LogMomentForm } from "@/app/student/(app)/moments/new/LogMomentForm";
import { createVouchRequest } from "@/lib/data/moments";
import { uploadAttachments } from "@/lib/moment-attachments";
import type { MomentRecord } from "@/lib/types";

vi.mock("@/components/auth/AuthGate", () => ({
  useCurrentUser: () => ({ id: "student-1", email: "student@umass.edu", name: "Student" }),
}));
vi.mock("@/lib/moment-attachments", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/moment-attachments")>(),
  uploadAttachments: vi.fn(),
}));
vi.mock("@/lib/data/moments", () => ({ createVouchRequest: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ UNIVERSITY_EMAIL_DOMAIN: "umass.edu" }));

const moment: MomentRecord = {
  id: "moment-1", title: "Project", type: "presentation", courseCode: "CS 320",
  date: "2026-11-13", status: "pending", studentName: "Student",
  studentEmail: "student@umass.edu", professorName: "Professor",
  professorEmail: "professor@umass.edu", commentCount: 0,
};

beforeEach(() => {
  vi.mocked(uploadAttachments).mockReset().mockResolvedValue({ uploaded: [], failed: [] });
  vi.mocked(createVouchRequest).mockReset().mockResolvedValue(moment);
});
afterEach(cleanup);

function fillForm() {
  render(<LogMomentForm />);
  fireEvent.change(screen.getByLabelText("What did you do?"), { target: { value: "Project" } });
  fireEvent.change(screen.getByLabelText("Course"), { target: { value: "CS 320" } });
  fireEvent.change(screen.getByLabelText("Professor's email"), { target: { value: "professor@umass.edu" } });
}

function submit() {
  fireEvent.submit(screen.getByLabelText("What did you do?").closest("form")!);
}

describe("LogMomentForm supporting materials", () => {
  it("should allow the supporting links to be added and removed", () => {
    render(<LogMomentForm />);
    fireEvent.click(screen.getByRole("button", { name: "Add link" }));
    expect(screen.getByLabelText("Link 2")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remove link 2" }));
    expect(screen.queryByLabelText("Link 2")).toBeNull();
  });

  it("should limit the form to five supporting links only", () => {
    render(<LogMomentForm />);
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole("button", { name: "Add link" }));
    expect(screen.getByLabelText("Link 5")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add link" })).toBeNull();
  });

  it("should show the file validation errors without losing selected files", () => {
    render(<LogMomentForm />);
    const picker = screen.getByTestId("attachment-input");
    fireEvent.change(picker, { target: { files: [new File(["hello"], "notes.pdf", { type: "application/pdf" })] } });
    fireEvent.change(picker, { target: { files: [new File(["hello"], "notes.txt", { type: "text/plain" })] } });
    expect(screen.getByText(/isn't a PNG, JPEG, MP4 or PDF/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove notes.pdf" })).toBeTruthy();
  });

  it("should give invalid supporting links before creating a moment", async () => {
    fillForm();
    fireEvent.change(screen.getByLabelText("Link 1"), { target: { value: "ftp://example.com/project" } });
    submit();
    expect(await screen.findByText(/Use a full http/)).toBeTruthy();
    expect(createVouchRequest).not.toHaveBeenCalled();
  });

  it("should show progress and prevents repeated submission while saving", async () => {
    let finish!: () => void;
    vi.mocked(uploadAttachments).mockReturnValueOnce(new Promise((resolve) => { finish = () => resolve({ uploaded: [], failed: [] }); }));
    fillForm();
    fireEvent.change(screen.getByTestId("attachment-input"), { target: { files: [new File(["photo"], "photo.png", { type: "image/png" })] } });
    submit();
    await screen.findByText("Uploading 1 file…");
    expect((screen.getByRole("button", { name: "Sending…" }) as HTMLButtonElement).disabled).toBe(true);
    submit();
    expect(createVouchRequest).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(await screen.findByText("Request sent")).toBeTruthy();
  });

  it("should clear all attachments and links when logging another moment", async () => {
    fillForm();
    fireEvent.change(screen.getByLabelText("Link 1"), { target: { value: "https://example.com/project" } });
    fireEvent.change(screen.getByTestId("attachment-input"), { target: { files: [new File(["hello"], "notes.pdf", { type: "application/pdf" })] } });
    submit();
    fireEvent.click(await screen.findByRole("button", { name: "Log another" }));
    expect((screen.getByLabelText("Link 1") as HTMLInputElement).value).toBe("");
    expect(screen.queryByRole("button", { name: "Remove notes.pdf" })).toBeNull();
  });
});
