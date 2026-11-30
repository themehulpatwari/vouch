import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "@/lib/api";
import { changesFrom, editMoment, formFrom } from "@/lib/moment-edit";
import type { MomentRecord } from "@/lib/types";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
}));

const existingMoment: MomentRecord = {
  id: "m1",
  title: "Demo day",
  type: "presentation",
  courseCode: "CS 320",
  date: "2026-10-01",
  status: "confirmed",
  description: "Showed our auth flow.",
  studentName: "Sam Student",
  studentEmail: "sam@umass.edu",
  professorName: "Pat Prof",
  professorEmail: "pat@umass.edu",
  commentCount: 0,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Moment editing functions", () => {
  it("returns only the updated fields from a form", () => {
    const updatedForm = {
      ...formFrom(existingMoment),
      title: " Demo day (updated) ",
      type: "meeting" as const,
    };

    const result = changesFrom(existingMoment, updatedForm);

    expect(result).toEqual({
      title: "Demo day (updated)",
      type: "meeting",
    });
  });

  it("ignores differences in course code spacing and email capitalization", () => {
    const updatedForm = {
      ...formFrom(existingMoment),
      courseCode: " cs  320 ",
      professorEmail: " PAT@umass.edu ",
    };

    expect(changesFrom(existingMoment, updatedForm)).toEqual({});
  });

  it("sets the description to null when the field is cleared", () => {
    const updatedForm = {
      ...formFrom(existingMoment),
      description: "   ",
    };

    expect(changesFrom(existingMoment, updatedForm)).toEqual({
      description: null,
    });
  });

  it("rejects professor email addresses outside the UMass domain", async () => {
    await expect(
      editMoment("m1", { professorEmail: "pat@gmail.com" }),
    ).rejects.toThrow("@umass.edu");

    expect(apiFetch).not.toHaveBeenCalled();
  });
});
