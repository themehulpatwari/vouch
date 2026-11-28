"use client";

import { Paperclip, X } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { FILE_ACCEPT, MAX_FILE_MB, MAX_FILES, fileSize } from "@/lib/supporting-materials";

export function AttachmentPicker({ files, onSelect, onRemove, disabled }: {
  files: File[];
  onSelect: (files: File[]) => void;
  onRemove: (index: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Input
        type="file"
        label="Files (optional)"
        hint={`PDF, PNG, JPEG or MP4 · Up to ${MAX_FILES} files, ${MAX_FILE_MB} MB each.`}
        accept={FILE_ACCEPT}
        multiple
        disabled={disabled}
        className="h-auto py-2.5 file:mr-3 file:cursor-pointer file:text-accent"
        onChange={(event) => {
          onSelect(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
      {files.length > 0 && (
        <ul className="flex flex-col gap-2">
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`} className="flex items-center gap-2 rounded-control bg-glass-subtle px-3 py-2 text-sm">
              <Paperclip size={16} aria-hidden className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1 break-all text-fg">{file.name} <span className="text-xs text-muted">({fileSize(file.size)})</span></span>
              <Button size="icon" variant="ghost" disabled={disabled} onClick={() => onRemove(index)} aria-label={`Remove ${file.name}`}>
                <X aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
