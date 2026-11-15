import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { addAttachments, deleteAttachment, fileSize, getSupportingMaterials, MAX_FILE_BYTES, saveSupportingMaterials, supportingLink, validateFiles } from "@/lib/supporting-materials";

// Minimal IndexedDB mock: pending writes commit only when the transaction completes.
type Materials = Awaited<ReturnType<typeof getSupportingMaterials>>;
let rows: Map<string, Materials>;
let failWrite = false;

beforeEach(() => {
  rows = new Map();
  failWrite = false;
  vi.stubGlobal("indexedDB", {
    open: () => {
      const openRequest = {
        result: {
          close: vi.fn(),
          transaction: () => {
            let saved: Materials | undefined;
            let aborted = false;
            const transaction = {
              oncomplete: () => {},
              onabort: () => {},
              abort: () => { aborted = true; transaction.onabort(); },
              objectStore: () => ({
                get: (id: string) => {
                  const request = { result: rows.get(id), onsuccess: () => {} };
                  queueMicrotask(() => {
                    request.onsuccess();
                    if (aborted) return;
                    if (saved) rows.set(saved.momentId, saved);
                    transaction.oncomplete();
                  });
                  return request;
                },
                put: (value: Materials) => {
                  if (failWrite) throw new Error("Storage full");
                  saved = value;
                },
              }),
            };
            return transaction;
          },
        },
        onsuccess: () => {},
      };
      queueMicrotask(() => openRequest.onsuccess());
      return openRequest;
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

describe("validateFiles", () => {
  it("should accept supported files within the size and count limits", () => {
    const files = ["notes.pdf", "photo.png", "photo.jpg", "photo.jpeg", "demo.mp4"].map((name) => new File(["hello"], name));
    expect(() => validateFiles(files)).not.toThrow();
  });

  it("should reject unsupported file extensions", () => {
    expect(() => validateFiles([new File(["hello"], "notes.txt")])).toThrow("choose a PDF, PNG, JPEG or MP4");
  });

  it("should reject all empty files and files larger than 25 MB", () => {
    const emptyFile = new File([], "empty.pdf", { type: "application/pdf" });
    const fileAtLimit = new File(["content"], "limit.pdf", { type: "application/pdf" });
    const oversizedFile = new File(["content"], "oversized.pdf", { type: "application/pdf" });
    Object.defineProperty(fileAtLimit, "size", { value: MAX_FILE_BYTES });
    Object.defineProperty(oversizedFile, "size", { value: MAX_FILE_BYTES + 1 });
    expect(() => validateFiles([emptyFile])).toThrow("empty.pdf is empty.");
    expect(() => validateFiles([fileAtLimit])).not.toThrow();
    expect(() => validateFiles([oversizedFile])).toThrow("oversized.pdf is too large (25 MB max).");
  });

  it("should count on existing attachments toward the five-file limit", () => {
    const file = new File(["hello"], "notes.pdf");
    expect(() => validateFiles([file], 4)).not.toThrow();
    expect(() => validateFiles([file], 5)).toThrow("up to 5 files");
  });
});

describe("supportingLink", () => {
  it("should accept HTTP and HTTPS links", () => {
    expect(supportingLink("http://example.com/project")).toBe("http://example.com/project");
    expect(supportingLink("https://example.com/project")).toBe("https://example.com/project");
  });

  it("should reject all invalid links, unsafe protocols, and oversized URLs", () => {
    expect(supportingLink("hello")).toBeNull();
    expect(supportingLink("javascript:alert(1)")).toBeNull();
    expect(supportingLink("https://example.com/" + "a".repeat(2048))).toBeNull();
  });
});

describe("fileSize", () => {
  it("should reformat file sizes in KB and MB", () => {
    expect(fileSize(1024)).toBe("1 KB");
    expect(fileSize(1024 * 1024)).toBe("1.0 MB");
  });
});

describe("local supporting materials storage", () => {
  it("returns empty materials for a moment with no saved data", async () => {
    expect(await getSupportingMaterials("missing")).toEqual({ momentId: "missing", links: [], files: [] });
  });

  it("should save and reload links and file blobs for the same moment", async () => {
    await saveSupportingMaterials("m1", ["https://example.com/"], [new File(["hello"], "notes.pdf")]);
    const saved = await getSupportingMaterials("m1");
    expect(saved.links).toEqual(["https://example.com/"]);
    expect(saved.files[0].fileName).toBe("notes.pdf");
    expect(saved.files[0].blob.size).toBe(5);
    expect(saved.files[0].blob.type).toBe("application/pdf");
  });

  it("should keep materials for different moment IDs separate", async () => {
    await saveSupportingMaterials("m1", ["https://one.example/"], []);
    await saveSupportingMaterials("m2", ["https://two.example/"], []);
    expect((await getSupportingMaterials("m1")).links).toEqual(["https://one.example/"]);
    expect((await getSupportingMaterials("m2")).links).toEqual(["https://two.example/"]);
  });

  it("should add files while preserving existing files and links", async () => {
    await saveSupportingMaterials("m1", ["https://example.com/"], [new File(["a"], "first.pdf")]);
    await addAttachments("m1", [new File(["b"], "second.pdf")]);
    const saved = await getSupportingMaterials("m1");
    expect(saved.links).toEqual(["https://example.com/"]);
    expect(saved.files.map((file) => file.fileName)).toEqual(["first.pdf", "second.pdf"]);
  });

  it("should delete only the selected attachment", async () => {
    await saveSupportingMaterials("m1", [], [new File(["a"], "first.pdf"), new File(["b"], "second.pdf")]);
    const saved = await getSupportingMaterials("m1");
    await deleteAttachment("m1", saved.files[0].id);
    expect((await getSupportingMaterials("m1")).files.map((file) => file.fileName)).toEqual(["second.pdf"]);
  });

  it("should report the storage failures without partially saving materials", async () => {
    await saveSupportingMaterials("m1", ["https://example.com/"], []);
    failWrite = true;
    await expect(saveSupportingMaterials("m1", [], [new File(["a"], "notes.pdf")])).rejects.toThrow("Storage full");
    expect(await getSupportingMaterials("m1")).toEqual({ momentId: "m1", links: ["https://example.com/"], files: [] });
  });
});
