"use client";

import { Paperclip } from "lucide-react";
import { type ReactNode, useRef } from "react";

import { Button } from "@/components/ui/Button";
import { ATTACHMENT_ACCEPT } from "@/lib/moment-attachments";

type AttachFilesButtonProps = {
  onPick: (files: File[]) => void;
  disabled?: boolean;
  children?: ReactNode;
  className?: string;
};

/** An outline "Attach files" button that opens the file picker for photos, videos and PDFs */
export function AttachFilesButton({ onPick, disabled, children = "Attach files", className }: AttachFilesButtonProps) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        accept={ATTACHMENT_ACCEPT}
        className="hidden"
        tabIndex={-1}
        aria-hidden
        data-testid="attachment-input"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          // Cleared so picking the same file again still fires onChange
          event.target.value = "";
          if (files.length > 0) onPick(files);
        }}
      />
      <Button variant="outline" size="sm" className={className} disabled={disabled} onClick={() => input.current?.click()}>
        <Paperclip strokeWidth={1.75} aria-hidden />
        {children}
      </Button>
    </>
  );
}
