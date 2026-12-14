"use client";

import { Plus, X } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { MAX_LINK_LENGTH, MAX_LINKS } from "@/lib/moment-links";

type LinksFieldProps = {
  links: string[];
  onChange: (links: string[]) => void;
  disabled?: boolean;
};

/** Up to 5 supporting link inputs, for logging a moment and for editing one */
export function LinksField({ links, onChange, disabled }: LinksFieldProps) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] font-medium text-fg-secondary">Supporting links (optional)</p>
      <p className="text-xs text-muted">Share a project, document or other context. Make sure your professor has access.</p>
      {links.map((link, index) => (
        <div key={index} className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <Input
              label={`Link ${index + 1}`}
              type="url"
              disabled={disabled}
              placeholder="https://…"
              maxLength={MAX_LINK_LENGTH}
              value={link}
              onChange={(event) => onChange(links.map((value, i) => (i === index ? event.target.value : value)))}
            />
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="mb-1.5"
            aria-label={`Remove link ${index + 1}`}
            disabled={disabled}
            onClick={() => onChange(links.filter((_, i) => i !== index))}
          >
            <X aria-hidden />
          </Button>
        </div>
      ))}
      {links.length < MAX_LINKS && (
        <Button variant="outline" size="sm" className="self-start" disabled={disabled} onClick={() => onChange([...links, ""])}>
          <Plus aria-hidden /> Add link
        </Button>
      )}
    </div>
  );
}
