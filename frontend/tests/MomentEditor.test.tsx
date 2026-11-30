import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MomentEditor } from "@/components/domain/MomentEditor";
import { ApiError } from "@/lib/api";
import { editMoment } from "@/lib/moment-edit";
import type { MomentRecord } from "@/lib/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: vi.fn(),
  }),
}));

vi.mock("@/lib/data/moments", () => ({
  deleteMoment: vi.fn(),
}));

vi.mock("@/lib/moment-edit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/moment-edit")>();

  return {
    ...actual,
    editMoment: vi.fn(),
  };
});

const unconfirmedMoment: MomentRecord = {
  id: "m1",
  title: "Demo day",
  type: "presentation",
  courseCode: "CS 320",
  date: "2026-10-01",
  status: "pending",
  studentName: "Sam Student",
  studentEmail: "sam@umass.edu",
  professorName: "Pat Prof",
  professorEmail: "pat@umass.edu",
  commentCount: 0,
};

const approvedMoment: MomentRecord = {
  ...unconfirmedMoment,
  status: "confirmed",
};

const editMock = vi.mocked(editMoment);
const savedCallback = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

function launchEditor(moment: MomentRecord) {
  render(
    <MomentEditor
      moment={moment}
      onSaved={savedCallback}
    />,
  );

  fireEvent.click(
    screen.getByRole("button", { name: "Edit moment" }),
  );
}

function changeTitle(value: string) {
  fireEvent.change(screen.getByLabelText("What did you do?"), {
    target: { value },
  });
}

describe("MomentEditor component", () => {
  it("saves changes to a pending moment without displaying a warning", async () => {
    const updatedMoment = {
      ...unconfirmedMoment,
      title: "Demo day (updated)",
    };

    editMock.mockResolvedValue(updatedMoment);

    launchEditor(unconfirmedMoment);

    expect(screen.queryByRole("note")).toBeNull();

    changeTitle("Demo day (updated)");

    fireEvent.click(
      screen.getByRole("button", { name: "Save changes" }),
    );

    expect(
      await screen.findByText(
        "Saved. Prof. Pat Prof will see the new version.",
      ),
    ).toBeTruthy();

    expect(editMock).toHaveBeenCalledWith("m1", {
      title: "Demo day (updated)",
    });

    expect(savedCallback).toHaveBeenCalledWith(updatedMoment);
  });

  it("displays a warning when modifying an already confirmed moment", async () => {
    editMock.mockResolvedValue({
      ...approvedMoment,
      title: "Demo day (updated)",
      status: "pending",
    });

    launchEditor(approvedMoment);

    const warningText = screen.getByRole("note").textContent;

    expect(warningText).toContain("This moment is confirmed.");
    expect(warningText).toContain(
      "sends it back to Prof. Pat Prof for approval",
    );

    changeTitle("Demo day (updated)");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Save and resend for approval",
      }),
    );

    expect(
      await screen.findByText(
        "Saved. It's pending again until Prof. Pat Prof approves the new version.",
      ),
    ).toBeTruthy();
  });

  it("does not submit when the form has no changes", () => {
    launchEditor(approvedMoment);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Save and resend for approval",
      }),
    );

    expect(editMock).not.toHaveBeenCalled();

    expect(
      screen.getByRole("button", { name: "Edit moment" }),
    ).toBeTruthy();
  });

  it("displays the error returned when an edit cannot be saved", async () => {
    const errorMessage =
      "nobody@umass.edu isn't a professor on Vouch yet.";

    editMock.mockRejectedValue(
      new ApiError(400, errorMessage),
    );

    launchEditor(unconfirmedMoment);

    fireEvent.change(screen.getByLabelText("Professor's email"), {
      target: { value: "nobody@umass.edu" },
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Save changes" }),
    );

    expect(
      (await screen.findByRole("alert")).textContent,
    ).toBe(errorMessage);

    expect(
      (screen.getByLabelText("Professor's email") as HTMLInputElement)
        .value,
    ).toBe("nobody@umass.edu");

    expect(savedCallback).not.toHaveBeenCalled();
  });
});
