import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LogMomentForm } from "@/app/student/(app)/moments/new/LogMomentForm";
import { createVouchRequest } from "@/lib/data/moments";
import { uploadAttachments } from "@/lib/moment-attachments";
import { saveSupportingMaterials } from "@/lib/supporting-materials";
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
vi.mock("@/lib/supporting-materials", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/supporting-materials")>(),
  saveSupportingMaterials: vi.fn(),
}));

const moment: MomentRecord = {
  id: "moment-1", title: "Project", type: "presentation", courseCode: "CS 320",
  date: "2026-11-13", status: "pending", studentName: "Student",
  studentEmail: "student@umass.edu", professorName: "Professor",
  professorEmail: "professor@umass.edu", commentCount: 0,
};

beforeEach(() => {
  vi.mocked(uploadAttachments).mockReset().mockResolvedValue({ uploaded: [], failed: [] });
  vi.mocked(createVouchRequest).mockReset().mockResolvedValue(moment);
  vi.mocked(saveSupportingMaterials).mockReset().mockResolvedValue(undefined);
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
    const picker = screen.getByLabelText("Files (optional)");
    fireEvent.change(picker, { target: { files: [new File(["hello"], "notes.pdf")] } });
    fireEvent.change(picker, { target: { files: [new File(["hello"], "notes.txt")] } });
    expect(screen.getByText(/choose a PDF, PNG, JPEG or MP4/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove notes.pdf" })).toBeTruthy();
  });

  it("should give invalid supporting links before creating a moment", async () => {
    fillForm();
    fireEvent.change(screen.getByLabelText("Link 1"), { target: { value: "ftp://example.com/project" } });
    submit();
    expect(await screen.findByText(/Use a full http/)).toBeTruthy();
    expect(createVouchRequest).not.toHaveBeenCalled();
  });

  it("should save materials locally using the created moment ID", async () => {
    fillForm();
    const file = new File(["hello"], "notes.pdf");
    fireEvent.change(screen.getByLabelText("Link 1"), { target: { value: "https://example.com/project" } });
    fireEvent.change(screen.getByLabelText("Files (optional)"), { target: { files: [file] } });
    submit();
    await screen.findByText("Request sent");
    expect(saveSupportingMaterials).toHaveBeenCalledWith("moment-1", ["https://example.com/project"], [file]);
  });

  it("should keep the attachment data out of the existing moment creation request", async () => {
    fillForm();
    fireEvent.change(screen.getByLabelText("Link 1"), { target: { value: "https://example.com/project" } });
    fireEvent.change(screen.getByLabelText("Files (optional)"), { target: { files: [new File(["hello"], "notes.pdf")] } });
    submit();
    await screen.findByText("Request sent");
    const input = vi.mocked(createVouchRequest).mock.calls[0][1];
    expect(input).not.toHaveProperty("files");
    expect(input).not.toHaveProperty("links");
  });

  it("should retry the failed local storage without creating a duplicate moment", async () => {
    vi.mocked(saveSupportingMaterials).mockRejectedValueOnce(new Error("Storage full"));
    fillForm();
    submit();
    await screen.findByText("Storage full");
    fireEvent.click(screen.getByRole("button", { name: "Finish request" }));
    await screen.findByText("Request sent");
    expect(createVouchRequest).toHaveBeenCalledTimes(1);
    expect(saveSupportingMaterials).toHaveBeenCalledTimes(2);
  });

  it("should show progress and prevents repeated submission while saving", async () => {
    let finish!: () => void;
    vi.mocked(saveSupportingMaterials).mockReturnValueOnce(new Promise<void>((resolve) => { finish = resolve; }));
    fillForm();
    submit();
    await screen.findByText("Saving attachments in this browser…");
    expect((screen.getByRole("button", { name: "Sending…" }) as HTMLButtonElement).disabled).toBe(true);
    submit();
    expect(createVouchRequest).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(await screen.findByText("Request sent")).toBeTruthy();
  });

  it("should clear all attachments and links when logging another moment", async () => {
    fillForm();
    fireEvent.change(screen.getByLabelText("Link 1"), { target: { value: "https://example.com/project" } });
    fireEvent.change(screen.getByLabelText("Files (optional)"), { target: { files: [new File(["hello"], "notes.pdf")] } });
    submit();
    fireEvent.click(await screen.findByRole("button", { name: "Log another" }));
    expect((screen.getByLabelText("Link 1") as HTMLInputElement).value).toBe("");
    expect(screen.queryByRole("button", { name: "Remove notes.pdf" })).toBeNull();
  });
});


describe("shared uploads alongside local materials", () => {
  it("uploads shared media and saves PDFs locally on the same moment", async () => {
    fillForm();
    const photo = new File(["photo"], "photo.png", { type: "image/png" });
    const pdf = new File(["pdf"], "notes.pdf", { type: "application/pdf" });
    const sharedPicker = document.querySelector('input[accept^="image/png"]')!;
    fireEvent.change(sharedPicker, { target: { files: [photo] } });
    fireEvent.change(screen.getByLabelText("Files (optional)"), { target: { files: [pdf] } });
    submit();
    await screen.findByText("Request sent");
    expect(uploadAttachments).toHaveBeenCalledWith("moment-1", [photo]);
    expect(saveSupportingMaterials).toHaveBeenCalledWith("moment-1", [], [pdf]);
  });

  it("does not upload shared files twice when local storage needs a retry", async () => {
    vi.mocked(saveSupportingMaterials).mockRejectedValueOnce(new Error("Storage full"));
    fillForm();
    const photo = new File(["photo"], "photo.png", { type: "image/png" });
    fireEvent.change(document.querySelector('input[accept^="image/png"]')!, { target: { files: [photo] } });
    submit();
    await screen.findByText("Storage full");
    fireEvent.click(screen.getByRole("button", { name: "Finish request" }));
    await screen.findByText("Request sent");
    expect(uploadAttachments).toHaveBeenCalledTimes(1);
    expect(createVouchRequest).toHaveBeenCalledTimes(1);
  });
});
