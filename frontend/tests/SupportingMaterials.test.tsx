import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SupportingMaterialsView } from "@/components/domain/SupportingMaterials";
import { addAttachments, deleteAttachment, getSupportingMaterials } from "@/lib/supporting-materials";
import type { MomentRecord } from "@/lib/types";

vi.mock("@/lib/supporting-materials", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/supporting-materials")>(),
  getSupportingMaterials: vi.fn(),
  addAttachments: vi.fn(),
  deleteAttachment: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(getSupportingMaterials).mockReset().mockResolvedValue({ momentId: "moment-1", links: [], files: [] });
  vi.mocked(addAttachments).mockReset().mockResolvedValue(undefined);
  vi.mocked(deleteAttachment).mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = vi.fn(() => "blob:test-file");
    static revokeObjectURL = vi.fn();
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const moment: MomentRecord = {
  id: "moment-1", title: "Project", type: "presentation", courseCode: "CS 320",
  date: "2026-11-13", status: "pending", studentName: "Student",
  studentEmail: "student@umass.edu", professorName: "Professor",
  professorEmail: "professor@umass.edu", commentCount: 0,
};

function savedFile(name = "notes.pdf", mimeType = "application/pdf") {
  return {
    id: name, fileName: name, mimeType, sizeBytes: 5,
    createdAt: "2026-11-13T12:00:00Z", blob: new Blob(["hello"], { type: mimeType }),
  };
}



describe("SupportingMaterialsView viewing", () => {
  it("should show the loading and empty states", async () => {
    render(<SupportingMaterialsView moment={moment} editable={false} />);
    expect(screen.getByText("Loading files…")).toBeTruthy();
    expect(await screen.findByText("No files attached.")).toBeTruthy();
  });

  it("should show the saved links that open in a new tab", async () => {
    vi.mocked(getSupportingMaterials).mockResolvedValue({
      momentId: moment.id, links: ["https://example.com/project"], files: [],
    });
    render(<SupportingMaterialsView moment={moment} editable={false} />);
    const link = await screen.findByRole("link");
    expect(link.getAttribute("href")).toBe("https://example.com/project");
    expect(link.getAttribute("target")).toBe("_blank");
  });

  it("should filter unsafe saved links that out of the view", async () => {
    vi.mocked(getSupportingMaterials).mockResolvedValue({
      momentId: moment.id, links: ["javascript:alert(1)", "https://example.com/project"], files: [],
    });
    render(<SupportingMaterialsView moment={moment} editable={false} />);
    await screen.findByRole("link");
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.queryByText("javascript:alert(1)")).toBeNull();
  });

  it("should show a PDF preview and a link to open the file", async () => {
    vi.mocked(getSupportingMaterials).mockResolvedValue({ momentId: moment.id, links: [], files: [savedFile()] });
    render(<SupportingMaterialsView moment={moment} editable={false} />);
    const link = await screen.findByRole("link", { name: /notes.pdf/ });
    expect(link.getAttribute("href")).toBe("blob:test-file");
    fireEvent.click(screen.getByText("Preview PDF"));
    expect(screen.getByTitle("PDF preview: notes.pdf").getAttribute("src")).toBe("blob:test-file");
  });

  it("should show previews for saved images and videos", async () => {
    vi.mocked(getSupportingMaterials).mockResolvedValue({
      momentId: moment.id, links: [], files: [savedFile("photo.png", "image/png"), savedFile("demo.mp4", "video/mp4")],
    });
    const { container } = render(<SupportingMaterialsView moment={moment} editable={false} />);
    expect((await screen.findByAltText("photo.png")).getAttribute("src")).toBe("blob:test-file");
    expect(container.querySelector("video")?.getAttribute("src")).toBe("blob:test-file");
  });

  it("should report a local storage failure and allows refreshing", async () => {
    vi.mocked(getSupportingMaterials).mockRejectedValueOnce(new Error("Storage unavailable"));
    render(<SupportingMaterialsView moment={moment} editable={false} />);
    await screen.findByText("Storage unavailable");
    fireEvent.click(screen.getByRole("button", { name: "Refresh files" }));
    expect(await screen.findByText("No files attached.")).toBeTruthy();
    expect(screen.queryByText("Storage unavailable")).toBeNull();
  });

  it("should reject temporary file URLs when the view unmounts", async () => {
    vi.mocked(getSupportingMaterials).mockResolvedValue({ momentId: moment.id, links: [], files: [savedFile()] });
    const { unmount } = render(<SupportingMaterialsView moment={moment} editable={false} />);
    await screen.findByRole("link", { name: /notes.pdf/ });
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test-file");
  });
});

describe("SupportingMaterialsView editing permissions", () => {
  it("should allow file selection and deletion when editable", async () => {
    vi.mocked(getSupportingMaterials).mockResolvedValue({ momentId: moment.id, links: [], files: [savedFile()] });
    render(<SupportingMaterialsView moment={moment} editable />);
    const file = new File(["hello"], "new.pdf");
    fireEvent.change(await screen.findByLabelText("Files (optional)"), { target: { files: [file] } });
    await waitFor(() => expect(addAttachments).toHaveBeenCalledWith(moment.id, [file]));
    await waitFor(() => expect((screen.getByRole("button", { name: "Delete notes.pdf" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Delete notes.pdf" }));
    await waitFor(() => expect(deleteAttachment).toHaveBeenCalledWith(moment.id, "notes.pdf"));
    await waitFor(() => expect((screen.getByRole("button", { name: "Refresh files" }) as HTMLButtonElement).disabled).toBe(false));
  });

  it("should hide the editing controls in the professor's read-only view", async () => {
    vi.mocked(getSupportingMaterials).mockResolvedValue({ momentId: moment.id, links: [], files: [savedFile()] });
    render(<SupportingMaterialsView moment={moment} editable={false} />);
    await screen.findByRole("link", { name: /notes.pdf/ });
    expect(screen.queryByLabelText("Files (optional)")).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete notes.pdf" })).toBeNull();
  });

  it("should disable adding files when five attachments are already saved", async () => {
    vi.mocked(getSupportingMaterials).mockResolvedValue({
      momentId: moment.id, links: [], files: Array.from({ length: 5 }, (_, i) => savedFile(`notes${i}.pdf`)),
    });
    render(<SupportingMaterialsView moment={moment} editable />);
    const picker = await screen.findByLabelText("Files (optional)") as HTMLInputElement;
    expect(picker.disabled).toBe(true);
  });

  it("should show all save and delete errors without losing displayed materials", async () => {
    vi.mocked(getSupportingMaterials).mockResolvedValue({ momentId: moment.id, links: [], files: [savedFile()] });
    vi.mocked(addAttachments).mockRejectedValueOnce(new Error("Save failed"));
    vi.mocked(deleteAttachment).mockRejectedValueOnce(new Error("Delete failed"));
    render(<SupportingMaterialsView moment={moment} editable />);
    fireEvent.change(await screen.findByLabelText("Files (optional)"), { target: { files: [new File(["hello"], "new.pdf")] } });
    await screen.findByText("Save failed");
    expect(screen.getByRole("link", { name: /notes.pdf/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Delete notes.pdf" }));
    await screen.findByText("Delete failed");
    expect(screen.getByRole("link", { name: /notes.pdf/ })).toBeTruthy();
  });
});
