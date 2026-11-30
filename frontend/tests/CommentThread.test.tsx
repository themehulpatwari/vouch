import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CommentThread } from "@/components/domain/CommentThread";
import { ApiError } from "@/lib/api";
import { addComment, getComments } from "@/lib/moment-comments";
import type { CommentRecord } from "@/lib/types";

vi.mock("@/lib/moment-comments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/moment-comments")>();

  return {
    ...actual,
    getComments: vi.fn(),
    addComment: vi.fn(),
  };
});

vi.mock("@/lib/data/moments", () => ({
  setCommentCount: vi.fn(),
}));

const currentUser = "sam@umass.edu";

const professorComment: CommentRecord = {
  id: "c1",
  body: "Can you add the slides?",
  createdAt: "2026-11-11T15:20:00Z",
  authorName: "Pat Prof",
  authorEmail: "pat@umass.edu",
  authorRole: "professor",
};

const studentComment: CommentRecord = {
  id: "c2",
  body: "Added them!",
  createdAt: "2026-11-11T17:05:00Z",
  authorName: "Sam Student",
  authorEmail: currentUser,
  authorRole: "student",
};

const getCommentsMock = vi.mocked(getComments);
const addCommentMock = vi.mocked(addComment);

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  cleanup();
});

function setupThread() {
  render(
    <CommentThread
      momentId="m1"
      currentEmail={currentUser}
    />,
  );
}

function enterComment(value: string) {
  fireEvent.change(screen.getByLabelText("Add a comment"), {
    target: { value },
  });
}

describe("CommentThread component", () => {
  it("displays comments in chronological order with their author roles", async () => {
    getCommentsMock.mockResolvedValue([
      professorComment,
      studentComment,
    ]);

    setupThread();

    const comments = await screen.findAllByRole("listitem");

    expect(comments).toHaveLength(2);
    expect(comments[0].textContent).toContain("Pat Prof");
    expect(comments[0].textContent).toContain("Professor");
    expect(comments[0].textContent).toContain("Can you add the slides?");

    expect(comments[1].textContent).toContain("Student");
    expect(comments[1].textContent).toContain("Added them!");
  });

  it("uses You instead of the current user's name", async () => {
    getCommentsMock.mockResolvedValue([studentComment]);

    setupThread();

    expect(await screen.findByText("You")).toBeTruthy();
    expect(screen.queryByText("Sam Student")).toBeNull();
  });

  it("displays an empty state when there are no comments", async () => {
    getCommentsMock.mockResolvedValue([]);

    setupThread();

    expect(
      await screen.findByText("No comments yet. Start the conversation below."),
    ).toBeTruthy();
  });

  it("prevents submitting a comment containing only whitespace", async () => {
    getCommentsMock.mockResolvedValue([]);

    setupThread();

    await screen.findByText(/No comments yet/);

    const submitButton = screen.getByRole("button", {
      name: "Post comment",
    }) as HTMLButtonElement;

    expect(submitButton.disabled).toBe(true);

    enterComment("   ");

    expect(submitButton.disabled).toBe(true);

    fireEvent.submit(submitButton.closest("form")!);

    expect(addCommentMock).not.toHaveBeenCalled();
  });

  it("adds a successfully submitted comment and resets the input", async () => {
    getCommentsMock.mockResolvedValue([professorComment]);
    addCommentMock.mockResolvedValue(studentComment);

    setupThread();

    await screen.findByText("Can you add the slides?");

    enterComment("  Added them!  ");

    fireEvent.click(
      screen.getByRole("button", { name: "Post comment" }),
    );

    expect(await screen.findByText("Added them!")).toBeTruthy();

    expect(addCommentMock).toHaveBeenCalledWith(
      "m1",
      "Added them!",
    );

    const commentInput = screen.getByLabelText(
      "Add a comment",
    ) as HTMLTextAreaElement;

    expect(commentInput.value).toBe("");
  });

  it("keeps the comment text if the submission is unsuccessful", async () => {
    getCommentsMock.mockResolvedValue([]);
    addCommentMock.mockRejectedValue(
      new ApiError(404, "Moment not found"),
    );

    setupThread();

    await screen.findByText(/No comments yet/);

    enterComment("Added them!");

    fireEvent.click(
      screen.getByRole("button", { name: "Post comment" }),
    );

    const errorMessage = await screen.findByRole("alert");
    const commentInput = screen.getByLabelText(
      "Add a comment",
    ) as HTMLTextAreaElement;

    expect(errorMessage.textContent).toBe("Moment not found");
    expect(commentInput.value).toBe("Added them!");
  });

  it("allows the user to reload comments after a loading error", async () => {
    getCommentsMock
      .mockRejectedValueOnce(new Error("Can't reach the Vouch server."))
      .mockResolvedValue([professorComment]);

    setupThread();

    expect(
      (await screen.findByRole("alert")).textContent,
    ).toBe("Can't reach the Vouch server.");

    fireEvent.click(
      screen.getByRole("button", { name: "Try again" }),
    );

    expect(
      await screen.findByText("Can you add the slides?"),
    ).toBeTruthy();

    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("identifies comments from deleted accounts", async () => {
    getCommentsMock.mockResolvedValue([
      {
        id: "c3",
        body: "Old note",
        createdAt: "2026-11-10T12:00:00Z",
      },
    ]);

    setupThread();

    expect(await screen.findByText("Deleted account")).toBeTruthy();
    expect(screen.getByText("Old note")).toBeTruthy();
  });
});
