/**
 * Tests for ApprovalQueue (components/admin/ApprovalQueue.tsx), the list on /admin where an
 * admin approves or rejects professor access requests.
 *
 * What the component does, in order:
 *   1. checkSession() — is anyone signed in? If not, show "Sign in first".
 *   2. getPendingApprovals() — GET /approvals/pending. A 403 means "not an admin".
 *   3. Show one card per request with Approve / Reject buttons.
 *   4. reviewApproval() — POST /approvals/{id}/approve or /reject, then remove the card.
 *
 * What we mock and why:
 *   - "@/lib/auth" (checkSession): the real one talks to Supabase. We just decide the answer.
 *   - "@/lib/admin" (getPendingApprovals, reviewApproval): the real ones call the FastAPI
 *     backend. Mocking them means no server is needed, and we can check exactly which
 *     request id and action the component sent.
 *   - We do NOT mock ApiError (from "@/lib/api"). The component checks `instanceof ApiError`
 *     to spot 403 and 409, so the tests must throw the real class.
 */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApprovalQueue } from "@/components/admin/ApprovalQueue";
import { getPendingApprovals, reviewApproval, type PendingApproval } from "@/lib/admin";
import { ApiError } from "@/lib/api";
import { checkSession } from "@/lib/auth";

// Replace the real modules with empty mock functions. Each test then says what they return
// with vi.mocked(fn).mockResolvedValue(...) (success) or .mockRejectedValue(...) (an error).
vi.mock("@/lib/auth", () => ({
  checkSession: vi.fn(),
}));

vi.mock("@/lib/admin", () => ({
  getPendingApprovals: vi.fn(),
  reviewApproval: vi.fn(),
}));

// A signed-in session, shaped like what checkSession() returns when the backend accepts the token
const adminSession = {
  status: "ready",
  user: { id: "admin-1", email: "admin@umass.edu", name: "Admin" },
} as const;

// Two fake rows, shaped like what GET /approvals/pending returns
const ada: PendingApproval = {
  id: "req-1",
  full_name: "Ada Prof",
  email: "ada@umass.edu",
  department: "Computer Science",
  title: "Assistant Professor",
  reason: "I teach CS 320.",
  created_at: "2026-11-01T09:00:00Z",
};
const grace: PendingApproval = { ...ada, id: "req-2", full_name: "Grace Prof", email: "grace@umass.edu" };

beforeEach(() => {
  // Default for every test: an admin is signed in and the queue has Ada and Grace.
  // Tests that need something else override these.
  vi.mocked(checkSession).mockResolvedValue(adminSession);
  vi.mocked(getPendingApprovals).mockResolvedValue([ada, grace]);
  vi.mocked(reviewApproval).mockResolvedValue(undefined);
});

afterEach(() => {
  // Remove the rendered component and forget every mock call, so tests don't affect each other
  cleanup();
  vi.clearAllMocks();
  // Undo any window.confirm stub (see the Reject tests)
  vi.unstubAllGlobals();
});

describe("ApprovalQueue", () => {
  it("lists every pending request", async () => {
    // Arrange: nothing extra, the beforeEach defaults give us Ada and Grace.

    // Act: show the component.
    render(<ApprovalQueue />);

    // Assert: both names appear. We use findByText (not getByText) because the list
    // loads asynchronously; findBy keeps retrying until the text shows up (or times out).
    expect(await screen.findByText("Ada Prof")).toBeTruthy();
    expect(screen.getByText("Grace Prof")).toBeTruthy();
    // The reason text is shown so the admin can decide
    expect(screen.getAllByText("I teach CS 320.")).toHaveLength(2);
  });

  it("approves a request and removes it from the list", async () => {
    // Arrange: defaults (reviewApproval succeeds).
    render(<ApprovalQueue />);
    // Wait for the list to load. Requests are shown oldest first, so the first
    // Approve button belongs to Ada's card and the second to Grace's.
    await screen.findByText("Ada Prof");

    // Act: the admin clicks Approve on Ada's card.
    fireEvent.click(screen.getAllByRole("button", { name: "Approve" })[0]);

    // Assert 1: the component called POST /approvals/req-1/approve (via reviewApproval).
    expect(reviewApproval).toHaveBeenCalledWith("req-1", "approve");
    // Assert 2: Ada's card goes away once the request finishes. waitFor retries the check,
    // because removing the card happens after the (mocked) request resolves.
    await waitFor(() => expect(screen.queryByText("Ada Prof")).toBeNull());
    // Assert 3: Grace is untouched, and a confirmation message is shown.
    expect(screen.getByText("Grace Prof")).toBeTruthy();
    expect(screen.getByText("Approved Ada Prof.")).toBeTruthy();
  });

  it("asks for confirmation before rejecting, and does nothing if the admin cancels", async () => {
    // Arrange: jsdom (the fake browser in tests) has no real confirm dialog. We stub
    // window.confirm to return false, as if the admin clicked "Cancel".
    const confirm = vi.fn(() => false);
    vi.stubGlobal("confirm", confirm);
    render(<ApprovalQueue />);
    await screen.findByText("Ada Prof");

    // Act: click Reject on the first card (Ada's).
    fireEvent.click(screen.getAllByRole("button", { name: "Reject" })[0]);

    // Assert: the dialog was shown, but because it was cancelled nothing was sent
    // to the backend and Ada is still listed.
    expect(confirm).toHaveBeenCalledOnce();
    expect(reviewApproval).not.toHaveBeenCalled();
    expect(screen.getByText("Ada Prof")).toBeTruthy();
  });

  it("rejects a request after the admin confirms", async () => {
    // Arrange: this time window.confirm returns true ("OK").
    vi.stubGlobal("confirm", vi.fn(() => true));
    render(<ApprovalQueue />);
    await screen.findByText("Ada Prof");

    // Act: click Reject on Ada's card.
    fireEvent.click(screen.getAllByRole("button", { name: "Reject" })[0]);

    // Assert: POST /approvals/req-1/reject was sent and Ada's card disappears.
    expect(reviewApproval).toHaveBeenCalledWith("req-1", "reject");
    await waitFor(() => expect(screen.queryByText("Ada Prof")).toBeNull());
  });

  it("removes a request that someone else already reviewed (409)", async () => {
    // Arrange: the backend answers 409 "already reviewed". That means another admin got
    // to it first, so it isn't pending anymore and the row should still disappear.
    vi.mocked(reviewApproval).mockRejectedValue(new ApiError(409, "Request not found or already reviewed"));
    render(<ApprovalQueue />);
    await screen.findByText("Ada Prof");

    // Act: click Approve on Ada's card (the first Approve button).
    fireEvent.click(screen.getAllByRole("button", { name: "Approve" })[0]);

    // Assert: the card is gone and the admin is told why, instead of seeing an error.
    await waitFor(() => expect(screen.queryByText("Ada Prof")).toBeNull());
    expect(screen.getByText("Ada Prof's request was already reviewed.")).toBeTruthy();
  });

  it("keeps the request and shows the error when approving fails", async () => {
    // Arrange: any other failure (here a server error) should NOT remove the row,
    // so the admin can try again.
    vi.mocked(reviewApproval).mockRejectedValue(new ApiError(500, "Internal Server Error"));
    render(<ApprovalQueue />);
    await screen.findByText("Ada Prof");

    // Act: click Approve on Ada's card.
    fireEvent.click(screen.getAllByRole("button", { name: "Approve" })[0]);

    // Assert: the error appears (FormMessage uses role="alert") and Ada is still listed.
    expect((await screen.findByRole("alert")).textContent).toBe("Internal Server Error");
    expect(screen.getByText("Ada Prof")).toBeTruthy();
  });

  it("tells a non-admin they can't use the page (403)", async () => {
    // Arrange: the signed-in account isn't an admin, so the backend's require_admin
    // check answers 403 to GET /approvals/pending.
    vi.mocked(getPendingApprovals).mockRejectedValue(new ApiError(403, "Admin access required"));

    // Act: show the component.
    render(<ApprovalQueue />);

    // Assert: the not-admin message is shown and there are no Approve buttons.
    expect(await screen.findByText("This account isn't an admin")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  });

  it("shows an empty state when nobody is waiting", async () => {
    // Arrange: the queue is empty.
    vi.mocked(getPendingApprovals).mockResolvedValue([]);

    // Act
    render(<ApprovalQueue />);

    // Assert
    expect(await screen.findByText("No requests waiting")).toBeTruthy();
  });

  it("asks a signed-out visitor to sign in", async () => {
    // Arrange: nobody is signed in.
    vi.mocked(checkSession).mockResolvedValue({ status: "signed-out" });

    // Act
    render(<ApprovalQueue />);

    // Assert: a sign-in link is shown, and we never asked the backend for the queue
    // (it would just answer 401 without a token).
    expect(await screen.findByText("Sign in first")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe("/student/login");
    expect(getPendingApprovals).not.toHaveBeenCalled();
  });

  it("can retry after the queue fails to load", async () => {
    // Arrange: the first load fails (e.g. the backend is down), the second one works.
    // mockRejectedValueOnce / mockResolvedValueOnce answer the 1st and 2nd calls in order.
    vi.mocked(getPendingApprovals)
      .mockRejectedValueOnce(new ApiError(0, "Can't reach the Vouch server."))
      .mockResolvedValueOnce([ada]);
    render(<ApprovalQueue />);
    expect(await screen.findByText("Couldn't load requests")).toBeTruthy();

    // Act: click Try again.
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    // Assert: the second load ran and Ada is now listed.
    expect(await screen.findByText("Ada Prof")).toBeTruthy();
  });
});
