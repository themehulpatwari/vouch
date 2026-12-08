import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SettingsPage } from "@/components/settings/SettingsPage";
import { apiFetch } from "@/lib/api";

vi.mock("@/lib/api", async (original) => ({
  ...await original<typeof import("@/lib/api")>(), apiFetch: vi.fn(),
}));
vi.mock("@/components/layout/TopBar", () => ({ TopBar: () => null }));
vi.mock("@/components/settings/AppearanceBar", () => ({ AppearanceBar: () => null }));

const PATH = "/api/profiles/me/settings";

async function mount(role: "student" | "professor") {
  render(<SettingsPage role={role} />);
  const toggle = screen.getByRole<HTMLButtonElement>("switch", { name: "Email notifications" });
  await waitFor(() => expect(toggle.disabled).toBe(false));
  return toggle;
}

beforeEach(() => vi.mocked(apiFetch).mockReset());
afterEach(cleanup);

describe.each(["student", "professor"] as const)("%s email notifications", (role) => {
  it("shows the saved preference, then saves each change", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({ theme: "light", emailNotifications: false })
      .mockResolvedValueOnce({ theme: "light", emailNotifications: true })
      .mockResolvedValueOnce({ theme: "light", emailNotifications: false });
    const toggle = await mount(role);
    expect(apiFetch).toHaveBeenCalledWith(PATH, expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(toggle.getAttribute("aria-checked")).toBe("false");

    fireEvent.click(toggle);
    await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("true"));
    expect(apiFetch).toHaveBeenLastCalledWith(PATH, { method: "PATCH", body: JSON.stringify({ emailNotifications: true }) });

    await waitFor(() => expect(toggle.disabled).toBe(false));
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("false"));
    expect(apiFetch).toHaveBeenLastCalledWith(PATH, { method: "PATCH", body: JSON.stringify({ emailNotifications: false }) });
  });

  it("keeps the old value and shows an error when saving fails", async () => {
    let rejectSave!: (reason: Error) => void;
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({ theme: "light", emailNotifications: true })
      .mockImplementationOnce(() => new Promise((_, reject) => { rejectSave = reject; }));
    const toggle = await mount(role);

    fireEvent.click(toggle);
    expect(toggle.disabled).toBe(true);
    await act(async () => rejectSave(new Error("Offline")));
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    expect(toggle.disabled).toBe(false);
    expect(screen.getByRole("status").textContent).toContain("Couldn’t save");
  });
});

it("tells each role which emails the switch controls", async () => {
  vi.mocked(apiFetch).mockResolvedValue({ theme: "light", emailNotifications: true });
  await mount("student");
  expect(screen.getByText("Get an email when a professor confirms your moment.")).toBeTruthy();
  cleanup();
  await mount("professor");
  expect(screen.getByText("Get an email when a student asks you to vouch for a moment.")).toBeTruthy();
});

it("shows an error when loading fails, and the switch stays usable", async () => {
  vi.mocked(apiFetch).mockRejectedValueOnce(new Error("Offline"));
  await mount("student");
  expect(screen.getByRole("status").textContent).toContain("Couldn’t load");
});
