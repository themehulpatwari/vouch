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

  it("sends JSON bodies as JSON but leaves FormData's Content-Type to the browser", async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(new Response("{}")));
    vi.stubGlobal("fetch", fetchMock);
    vi.mocked(getAccessToken).mockResolvedValue("abc123");

    await apiFetch("/api/x", { method: "POST", body: JSON.stringify({ a: 1 }) });
    await apiFetch("/api/x", { method: "POST", body: new FormData() });

    expect(fetchMock.mock.calls[0][1].headers.get("Content-Type")).toBe("application/json");
    expect(fetchMock.mock.calls[1][1].headers.has("Content-Type")).toBe(false);
  });

  it("returns null for a 204 with no body", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    vi.mocked(getAccessToken).mockResolvedValue("abc123");

    await expect(apiFetch("/api/x", { method: "DELETE" })).resolves.toBeNull();
  });

  it("throws the error message from the backend", async () => {
    const body = JSON.stringify({ detail: "A university email address is required" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body, { status: 403 })));
    vi.mocked(getAccessToken).mockResolvedValue("abc123");

    await expect(apiFetch("/auth/me")).rejects.toThrow("A university email address is required");
  });
});
