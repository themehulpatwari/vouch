import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProfessorApprovalForm } from "@/components/auth/ProfessorApprovalForm";
import { ApiError } from "@/lib/api";
import { submitProfessorApprovalRequest } from "@/lib/professor-approval";

vi.mock("@/lib/professor-approval", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/professor-approval")>(),
  approvalRequestsAvailable: true,
  submitProfessorApprovalRequest: vi.fn(),
}));

afterEach(cleanup);
beforeEach(() => { vi.mocked(submitProfessorApprovalRequest).mockReset(); });

function fillForm() {
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Example Professor" } });
  fireEvent.change(screen.getByLabelText("Institutional email"), { target: { value: "professor@umass.edu" } });
  fireEvent.change(screen.getByLabelText("Department"), { target: { value: "Computer Science" } });
  fireEvent.change(screen.getByLabelText("Academic title"), { target: { value: "Assistant Professor" } });
  fireEvent.change(screen.getByLabelText("Reason for requesting access"), { target: { value: "I would like to support my students." } });
}

describe("ProfessorApprovalForm", () => {
  it("should validate required fields and focus on the first error", () => {
    render(<ProfessorApprovalForm />);
    fireEvent.submit(screen.getByRole("form"));
    expect(submitProfessorApprovalRequest).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByLabelText("Full name"));
    expect(screen.getByLabelText("Full name").getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Tell us why you need professor access.")).toBeTruthy();
  });

  it("should reject a noninstitutional email before sending", () => {
    render(<ProfessorApprovalForm />);
    fillForm();
    fireEvent.change(screen.getByLabelText("Institutional email"), { target: { value: "professor@example.com" } });
    fireEvent.submit(screen.getByRole("form"));
    expect(submitProfessorApprovalRequest).not.toHaveBeenCalled();
    expect(screen.getByText("Use your @umass.edu institutional email.")).toBeTruthy();
  });

  it("should show success only after acceptance and prevents duplicate submissions", async () => {
    let resolve!: () => void;
    vi.mocked(submitProfessorApprovalRequest).mockReturnValue(new Promise<void>((done) => { resolve = done; }));
    render(<ProfessorApprovalForm />);
    fillForm();
    fireEvent.submit(screen.getByRole("form"));
    fireEvent.submit(screen.getByRole("form"));
    expect(submitProfessorApprovalRequest).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Approval request submitted")).toBeNull();
    expect((screen.getByRole("button", { name: "Submitting request…" }) as HTMLButtonElement).disabled).toBe(true);
    resolve();
    expect(await screen.findByText("Approval request submitted")).toBeTruthy();
    expect(screen.getByText("professor@umass.edu")).toBeTruthy();
    expect(screen.queryByRole("form")).toBeNull();
  });

  it("should keep values and allow retry after failure", async () => {
    vi.mocked(submitProfessorApprovalRequest).mockRejectedValueOnce(new Error("Can't reach the Vouch server."));
    render(<ProfessorApprovalForm />);
    fillForm();
    fireEvent.submit(screen.getByRole("form"));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect((screen.getByLabelText("Department") as HTMLInputElement).value).toBe("Computer Science");
    vi.mocked(submitProfessorApprovalRequest).mockResolvedValueOnce();
    fireEvent.submit(screen.getByRole("form"));
    await waitFor(() => expect(screen.getByText("Approval request submitted")).toBeTruthy());
  });

  it("should explain an existing request without claiming success", async () => {
    vi.mocked(submitProfessorApprovalRequest).mockRejectedValue(new ApiError(409, "Conflict"));
    render(<ProfessorApprovalForm />);
    fillForm();
    await act(async () => { fireEvent.submit(screen.getByRole("form")); });
    expect(screen.getByRole("alert").textContent).toContain("already exists");
    expect(screen.queryByText("Approval request submitted")).toBeNull();
  });
});
