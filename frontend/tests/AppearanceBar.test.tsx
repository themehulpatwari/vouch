import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppearanceBar } from "@/components/settings/AppearanceBar";
import { ThemeProvider } from "@/components/settings/ThemeProvider";
import { ApiError, apiFetch } from "@/lib/api";
import { themeBootstrap } from "@/lib/theme";

vi.mock("@/lib/api", async (original) => ({
  ...await original<typeof import("@/lib/api")>(), apiFetch: vi.fn(),
}));

function mount() {
  render(<ThemeProvider><AppearanceBar /></ThemeProvider>);
  return screen.getByRole<HTMLButtonElement>("button", { name: "Dark mode" });
}

describe("appearance", () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    vi.mocked(apiFetch).mockReset();
  });

  it("uses cached dark before hydration, then honors the account on load", async () => {
    localStorage.setItem("vouch.theme", "dark");
    Function(themeBootstrap)();
    expect(document.documentElement.dataset.theme).toBe("dark");
    vi.mocked(apiFetch).mockResolvedValue({ theme: "light" });
    const button = mount();
    await waitFor(() => expect(button.disabled).toBe(false));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem("vouch.theme")).toBe("light");
  });

  it("updates immediately, serializes clicks, and rolls back a failed save", async () => {
    let rejectSave!: (reason: Error) => void;
    vi.mocked(apiFetch).mockResolvedValueOnce({ theme: "dark" })
      .mockImplementationOnce(() => new Promise((_, reject) => { rejectSave = reject; }));
    const button = mount();
    await waitFor(() => expect(button.disabled).toBe(false));
    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(button.disabled).toBe(true);
    await act(async () => rejectSave(new Error("Offline")));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByRole("status").textContent).toContain("Couldn’t save");
    expect(button.disabled).toBe(false);
  });

  it("explains a missing migration and reloads settings after Retry", async () => {
    const message = "Appearance is unavailable until the profile theme migration is applied.";
    vi.mocked(apiFetch).mockRejectedValueOnce(new ApiError(503, message)).mockResolvedValueOnce({ theme: "light" });
    const button = mount();
    expect((await screen.findByRole("status")).textContent).toContain(message);
    expect(button.disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(button.disabled).toBe(false));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("saves the selected theme and updates the first-paint cache", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({ theme: "light" }).mockResolvedValueOnce({ theme: "dark" });
    const button = mount();
    await waitFor(() => expect(button.disabled).toBe(false));
    fireEvent.click(button);
    await waitFor(() => expect(localStorage.getItem("vouch.theme")).toBe("dark"));
    expect(apiFetch).toHaveBeenLastCalledWith("/api/profiles/me/settings", {
      method: "PATCH", body: JSON.stringify({ theme: "dark" }),
    });
    expect(button.getAttribute("aria-pressed")).toBe("true");
  });
});
