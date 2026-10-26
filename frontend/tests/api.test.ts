import { describe, expect, it, vi } from "vitest";

import { apiFetch } from "@/lib/api";
import { getAccessToken } from "@/lib/supabase";

vi.mock("@/lib/supabase", () => ({ getAccessToken: vi.fn() }));

describe("apiFetch", () => {
  it("sends the access token to the backend", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true })));
    vi.stubGlobal("fetch", fetchMock);
    vi.mocked(getAccessToken).mockResolvedValue("abc123");

    const data = await apiFetch("/auth/me");

    expect(data).toEqual({ ok: true });
    const headers = fetchMock.mock.calls[0][1].headers;
    expect(headers.get("Authorization")).toBe("Bearer abc123");
  });

  it("throws the error message from the backend", async () => {
    const body = JSON.stringify({ detail: "A university email address is required" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body, { status: 403 })));
    vi.mocked(getAccessToken).mockResolvedValue("abc123");

    await expect(apiFetch("/auth/me")).rejects.toThrow("A university email address is required");
  });
});
