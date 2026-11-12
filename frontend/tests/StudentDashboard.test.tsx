import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { StudentDashboard } from "@/app/student/(app)/dashboard/StudentDashboard";
import { useMomentsFor } from "@/lib/data/moments";

vi.mock("@/components/auth/AuthGate", () => ({
  useCurrentUser: () => ({ id: "1", email: "dat@umass.edu", name: "Dat Nguyen" }),
}));
vi.mock("@/lib/data/moments", () => ({ useMomentsFor: vi.fn() }));

const moment = {
  type: "presentation",
  courseCode: "CS 320",
  date: "2026-10-07",
  studentName: "Dat Nguyen",
  studentEmail: "dat@umass.edu",
  professorName: "prof",
  professorEmail: "prof@umass.edu",
  commentCount: 0,
} as const;

describe("StudentDashboard", () => {
  it("welcomes the student by first name", () => {
    vi.mocked(useMomentsFor).mockReturnValue([]);

    render(<StudentDashboard />);

    expect(screen.getByText("Dat")).toBeTruthy();
    expect(screen.getByText("No moments yet")).toBeTruthy();
  });

  it("shows the student's moments and counts", () => {
    vi.mocked(useMomentsFor).mockReturnValue([
      { ...moment, id: "1", title: "Sprint demo", status: "pending" },
      { ...moment, id: "2", title: "Midterm", status: "confirmed" },
      { ...moment, id: "3", title: "Office hours", status: "pending" },
    ]);

    render(<StudentDashboard />);

    expect(screen.getByText("Sprint demo")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy(); // moments
    expect(screen.getByText("2")).toBeTruthy(); // pending
    expect(screen.getByText("1")).toBeTruthy(); // confirmed
  });
});
