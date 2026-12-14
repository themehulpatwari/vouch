import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "@/lib/api";
import { createVouchRequest, setMomentStatus, useMoments } from "@/lib/data/moments";
import type { MomentRecord } from "@/lib/types";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }));

const student = { id: "1", email: "dat@umass.edu", name: "Dat Nguyen" };
const moment: MomentRecord = {
  id: "m1",
  title: "Demo day",
  type: "presentation",
  courseCode: "CS 320",
  date: "2026-10-01",
  status: "pending",
  studentName: "Dat Nguyen",
  studentEmail: student.email,
  professorName: "prof",
  professorEmail: "prof@umass.edu",
  commentCount: 0,
};
const input = {
  title: " Demo day ",
  type: "presentation" as const,
  courseCode: "CS 320",
  date: "2026-10-01",
  description: " ",
  professorEmail: " PROF@umass.edu ",
};

beforeEach(() => {
  vi.mocked(apiFetch).mockReset();
});

describe("moments data", () => {
  it("loads each side's list from the backend", async () => {
    vi.mocked(apiFetch).mockResolvedValue([moment]);
    const { result } = renderHook(() => useMoments("load@umass.edu", "professor"));

    expect(result.current.loaded).toBe(false);
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.moments).toEqual([moment]);
    expect(apiFetch).toHaveBeenCalledWith("/api/moments?as=professor");
  });

  it("reports a failed load", async () => {
    vi.mocked(apiFetch).mockRejectedValue(new Error("Can't reach the Vouch server."));
    const { result } = renderHook(() => useMoments("fail@umass.edu", "student"));

    await waitFor(() => expect(result.current.error).toBe("Can't reach the Vouch server."));
  });

  it("sends a new moment and adds it to the student's list", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce([]);
    const { result } = renderHook(() => useMoments(student.email, "student"));
    await waitFor(() => expect(result.current.loaded).toBe(true));

    vi.mocked(apiFetch).mockResolvedValueOnce(moment);
    await act(() => createVouchRequest(student, input));

    expect(apiFetch).toHaveBeenLastCalledWith("/api/moments", {
      method: "POST",
      body: JSON.stringify({
        title: "Demo day",
        type: "presentation",
        courseCode: "CS 320",
        date: "2026-10-01",
        professorEmail: "prof@umass.edu",
        links: [],
      }),
    });
    expect(result.current.moments).toEqual([moment]);
  });

  it("checks the professor email domain before calling the backend", async () => {
    await expect(createVouchRequest(student, { ...input, professorEmail: "x@gmail.com" })).rejects.toThrow("@umass.edu");
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("rolls back a status change the backend refuses", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce([moment]);
    const { result } = renderHook(() => useMoments("rollback@umass.edu", "professor"));
    await waitFor(() => expect(result.current.loaded).toBe(true));

    vi.mocked(apiFetch).mockRejectedValueOnce(new Error("Moment not found"));
    await act(() => expect(setMomentStatus("m1", "confirmed")).rejects.toThrow("Moment not found"));

    expect(result.current.moments[0].status).toBe("pending");
  });

  it("saves a status change", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce([moment]);
    const { result } = renderHook(() => useMoments("confirm@umass.edu", "professor"));
    await waitFor(() => expect(result.current.loaded).toBe(true));

    vi.mocked(apiFetch).mockResolvedValueOnce({ ...moment, status: "confirmed" });
    await act(() => setMomentStatus("m1", "confirmed"));

    expect(apiFetch).toHaveBeenLastCalledWith("/api/moments/m1/status", {
      method: "PATCH",
      body: JSON.stringify({ status: "confirmed" }),
    });
    expect(result.current.moments[0].status).toBe("confirmed");
  });
});
