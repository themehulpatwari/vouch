import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SettingsPage } from "@/components/settings/SettingsPage";

vi.mock("@/components/layout/TopBar", () => ({ TopBar: () => null }));
vi.mock("@/components/settings/AppearanceBar", () => ({ AppearanceBar: () => null }));

afterEach(cleanup);

it("should turn student notifications off and on", () => {
  render(<SettingsPage role="student" />);
  const toggle = screen.getByRole("switch", { name: "Moment emails" });

  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-checked")).toBe("true");
});

it("should turn professor notifications off and on", () => {
  render(<SettingsPage role="professor" />);
  const toggle = screen.getByRole("switch", { name: "Moment emails" });

  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-checked")).toBe("true");
});
