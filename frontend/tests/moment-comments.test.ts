import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "@/lib/api";
import { addComment, getComments } from "@/lib/moment-comments";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Comment API functions", () => {
  it("retrieves comments for a moment", async () => {
    vi.mocked(apiFetch).mockResolvedValue([]);

    const result = await getComments("m1");

    expect(result).toEqual([]);
    expect(apiFetch).toHaveBeenCalledWith("/api/moments/m1/comments");
  });

  it("creates a comment after removing extra whitespace", async () => {
    await addComment("m1", "  Can you add the slides?  ");

    expect(apiFetch).toHaveBeenCalledWith(
      "/api/moments/m1/comments",
      {
        method: "POST",
        body: JSON.stringify({
          body: "Can you add the slides?",
        }),
      },
    );
  });
});
