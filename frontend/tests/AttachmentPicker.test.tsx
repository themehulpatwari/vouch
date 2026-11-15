import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AttachmentPicker } from "@/components/domain/AttachmentPicker";

afterEach(cleanup);

describe("AttachmentPicker", () => {
  it("should show the file picker and support file limits", () => {
    render(<AttachmentPicker files={[]} onSelect={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByLabelText("Files (optional)").getAttribute("type")).toBe("file");
    expect(screen.getByText("PDF, PNG, JPEG or MP4 · Up to 5 files, 25 MB each.")).toBeTruthy();
  });

  it("should pass all the selected files to onSelect", () => {
    const onSelect = vi.fn();
    const files = [new File(["a"], "first.pdf"), new File(["b"], "second.pdf")];
    render(<AttachmentPicker files={[]} onSelect={onSelect} onRemove={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Files (optional)"), { target: { files } });
    expect(onSelect).toHaveBeenCalledWith(files);
  });

  it("should show selected file names and sizes", () => {
    render(<AttachmentPicker files={[new File(["hello"], "notes.pdf")]} onSelect={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByText("notes.pdf")).toBeTruthy();
    expect(screen.getByText("(1 KB)")).toBeTruthy();
  });

  it("should pass all the selected files index to onRemove", () => {
    const onRemove = vi.fn();
    const files = [new File(["a"], "first.pdf"), new File(["b"], "second.pdf")];
    render(<AttachmentPicker files={files} onSelect={vi.fn()} onRemove={onRemove} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove first.pdf" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove second.pdf" }));
    expect(onRemove.mock.calls).toEqual([[0], [1]]);
  });

  it("should disable file selection and removal when disabled", () => {
    render(<AttachmentPicker files={[new File(["hello"], "notes.pdf")]} onSelect={vi.fn()} onRemove={vi.fn()} disabled />);
    expect((screen.getByLabelText("Files (optional)") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Remove notes.pdf" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("should allow the same file to be selected again after removal", () => {
    const file = new File(["hello"], "notes.pdf");
    const onSelect = vi.fn();
    const { rerender } = render(<AttachmentPicker files={[file]} onSelect={onSelect} onRemove={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove notes.pdf" }));
    rerender(<AttachmentPicker files={[]} onSelect={onSelect} onRemove={vi.fn()} />);
    const input = screen.getByLabelText("Files (optional)") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });
    expect(onSelect).toHaveBeenCalledWith([file]);
    expect(input.value).toBe("");
  });
});
