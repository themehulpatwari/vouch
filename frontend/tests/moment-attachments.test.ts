import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "@/lib/api";
import {
  ATTACHMENT_MAX_BYTES,
  attachmentProblem,
  canChangeAttachments,
  deleteAttachment,
  formatBytes,
  getAttachments,
  uploadAttachment,
  uploadAttachments,
} from "@/lib/moment-attachments";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }));

const file = (name: string, type: string, size = 10) => {
  const f = new File(["x"], name, { type });
  Object.defineProperty(f, "size", { value: size });
  return f;
};

beforeEach(() => {
  vi.mocked(apiFetch).mockReset();
});

describe("moment attachments", () => {
  it("lists a moment's attachments", async () => {
    vi.mocked(apiFetch).mockResolvedValue([]);
    await getAttachments("m1");
    expect(apiFetch).toHaveBeenCalledWith("/api/moments/m1/attachments");
  });

  it("uploads a file as multipart form data under the field `file`", async () => {
    vi.mocked(apiFetch).mockResolvedValue({ id: "a1" });
    const png = file("demo.png", "image/png");

    await uploadAttachment("m1", png);

    const [path, init] = vi.mocked(apiFetch).mock.calls[0];
    expect(path).toBe("/api/moments/m1/attachments");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBeInstanceOf(FormData);
    expect((init?.body as FormData).get("file")).toBeInstanceOf(File);
  });

  it("deletes an attachment", async () => {
    vi.mocked(apiFetch).mockResolvedValue(null);
    await deleteAttachment("m1", "a1");
    expect(apiFetch).toHaveBeenCalledWith("/api/moments/m1/attachments/a1", { method: "DELETE" });
  });

  it("keeps uploading after one file fails, and reports why", async () => {
    vi.mocked(apiFetch)
      .mockRejectedValueOnce(new Error("Only PNG, JPEG and MP4 files can be attached."))
      .mockResolvedValueOnce({ id: "a2" });
    const onUploaded = vi.fn();

    const result = await uploadAttachments("m1", [file("a.png", "image/png"), file("b.jpg", "image/jpeg")], onUploaded);

    expect(result.uploaded).toEqual([{ id: "a2" }]);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0].reason).toBe("Only PNG, JPEG and MP4 files can be attached.");
    expect(onUploaded).toHaveBeenCalledOnce();
  });

  it("flags files the backend would reject", () => {
    expect(attachmentProblem(file("ok.mp4", "video/mp4"))).toBeNull();
    expect(attachmentProblem(file("blank-type", ""))).toBeNull(); // backend decides
    expect(attachmentProblem(file("empty.png", "image/png", 0))).toMatch(/empty/);
    expect(attachmentProblem(file("big.png", "image/png", ATTACHMENT_MAX_BYTES + 1))).toMatch(/too large/);
    expect(attachmentProblem(file("doc.txt", "text/plain"))).toMatch(/PNG, JPEG, MP4 or PDF/);
  });

  it("only lets attachments change while the moment is pending", () => {
    expect(canChangeAttachments("pending")).toBe(true);
    expect(canChangeAttachments("confirmed")).toBe(false);
    expect(canChangeAttachments("declined")).toBe(false);
  });

  it("formats file sizes", () => {
    expect(formatBytes(500)).toBe("500 B");
    expect(formatBytes(183204)).toBe("179 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });
});
