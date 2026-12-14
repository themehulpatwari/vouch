import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MomentAttachments } from "@/components/domain/MomentAttachments";
import { apiFetch } from "@/lib/api";
import type { AttachmentRecord } from "@/lib/types";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }));

const photo: AttachmentRecord = {
  id: "a1",
  fileName: "demo.png",
  mimeType: "image/png",
  sizeBytes: 183204,
  createdAt: "2026-11-11T14:02:11+00:00",
  url: "https://example.supabase.co/storage/v1/object/sign/demo.png?token=t",
};

/** Answers the attachment endpoints: GET lists `existing`, POST returns `uploaded`, DELETE succeeds */
function backend(existing: AttachmentRecord[], uploaded?: AttachmentRecord) {
  vi.mocked(apiFetch).mockImplementation(async (_path, init) => {
    if (init?.method === "POST") return uploaded;
    if (init?.method === "DELETE") return null;
    return existing;
  });
}

const calls = (method: string) => vi.mocked(apiFetch).mock.calls.filter(([, init]) => init?.method === method);

beforeEach(() => {
  vi.mocked(apiFetch).mockReset();
});

describe("MomentAttachments", () => {
  it("shows the moment's files to the professor, without edit controls", async () => {
    backend([photo]);

    render(<MomentAttachments momentId="m1" status="pending" editable={false} />);

    expect(await screen.findByText("demo.png")).toBeTruthy();
    expect(screen.getByText("179 KB")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /add files/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /remove demo.png/i })).toBeNull();
  });

  it("lets the student upload a file while the moment is pending", async () => {
    backend([], photo);

    render(<MomentAttachments momentId="m1" status="pending" editable />);
    await screen.findByRole("button", { name: /add files/i });

    const png = new File(["x"], "demo.png", { type: "image/png" });
    fireEvent.change(screen.getByTestId("attachment-input"), { target: { files: [png] } });

    expect(await screen.findByText("demo.png")).toBeTruthy();
    const [path, init] = calls("POST")[0];
    expect(path).toBe("/api/moments/m1/attachments");
    expect((init?.body as FormData).get("file")).toBe(png);
  });

  it("rejects an unsupported file without uploading it", async () => {
    backend([]);

    render(<MomentAttachments momentId="m1" status="pending" editable />);
    await screen.findByRole("button", { name: /add files/i });

    const text = new File(["x"], "notes.txt", { type: "text/plain" });
    fireEvent.change(screen.getByTestId("attachment-input"), { target: { files: [text] } });

    expect(await screen.findByText(/notes.txt isn't a PNG, JPEG, MP4 or PDF/)).toBeTruthy();
    expect(calls("POST")).toHaveLength(0);
  });

  it("lets the student remove a file", async () => {
    backend([photo]);

    render(<MomentAttachments momentId="m1" status="pending" editable />);
    fireEvent.click(await screen.findByRole("button", { name: /remove demo.png/i }));

    await waitFor(() => expect(screen.queryByText("demo.png")).toBeNull());
    expect(calls("DELETE")[0][0]).toBe("/api/moments/m1/attachments/a1");
  });

  it("locks attachments once the professor has responded", async () => {
    backend([photo]);

    render(<MomentAttachments momentId="m1" status="confirmed" editable reviewer="Prof. Minea" />);

    expect(await screen.findByText(/locked now that Prof. Minea has responded/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /add files/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /remove demo.png/i })).toBeNull();
  });
});
