"use client";

import { ExternalLink, Paperclip, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { AttachmentPicker } from "@/components/domain/AttachmentPicker";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { errorMessage } from "@/lib/format";
import { addAttachments, deleteAttachment, fileSize, getSupportingMaterials, supportingLink } from "@/lib/supporting-materials";
import type { LocalAttachmentRecord, MomentRecord } from "@/lib/types";

export function SupportingMaterialsView({ moment, editable }: { moment: MomentRecord; editable: boolean }) {
  const [attachments, setAttachments] = useState<LocalAttachmentRecord[] | null>(null);
  const [links, setLinks] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let objectUrls: string[] = [];
    async function load() {
      try {
        const materials = await getSupportingMaterials(moment.id);
        if (!cancelled) {
          objectUrls.forEach((url) => URL.revokeObjectURL(url));
          const files = materials.files.map(({ blob, ...file }) => ({ ...file, url: URL.createObjectURL(blob) }));
          objectUrls = files.map((file) => file.url);
          setAttachments(files);
          setLinks(materials.links.map(supportingLink).filter((link): link is string => link !== null));
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(errorMessage(e));
      }
    }
    void load();
    // Pick up local changes when switching between student and professor views.
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelled = true;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [moment.id, attempt]);

  async function add(files: File[]) {
    if (busy || attachments === null || !files.length) return;
    setError(null);
    setBusy(true);
    try {
      await addAttachments(moment.id, files);
      setAttempt((value) => value + 1);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    setError(null);
    try {
      await deleteAttachment(moment.id, id);
      setAttempt((value) => value + 1);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-5 flex flex-col gap-3 border-t border-glass-border pt-5" aria-label="Supporting materials">
      <h3 className="flex items-center gap-2 text-sm font-medium text-fg"><Paperclip size={16} aria-hidden /> Supporting materials</h3>
      <p className="text-xs text-muted">Files and links shown here are saved in this browser only.</p>
      {links.length > 0 && (
        <ul className="flex flex-col gap-2">
          {links.map((url, index) => (
            <li key={`${url}-${index}`}>
              <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-start gap-2 text-sm text-accent underline underline-offset-2">
                <ExternalLink size={16} className="mt-0.5 shrink-0" aria-hidden />
                <span className="break-all">{url}</span><span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {attachments === null ? (
        <p className="text-sm text-muted" aria-busy={!error}>Loading files…</p>
      ) : attachments.length === 0 ? (
        <p className="text-sm text-muted">No files attached.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {attachments.map((file) => (
            <li key={file.id} className="min-w-0 rounded-control border border-glass-border bg-glass-subtle p-3">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  {file.url ? (
                    <a href={file.url} target="_blank" rel="noopener noreferrer" className="text-sm break-all text-accent underline underline-offset-2">
                      {file.fileName}<span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  ) : <p className="text-sm break-all text-fg">{file.fileName}</p>}
                  <p className="mt-1 text-xs text-muted">{fileSize(file.sizeBytes)}{!file.url && " · Preview unavailable. Try refreshing files."}</p>
                </div>
                {editable && <Button size="icon" variant="ghost" disabled={busy} onClick={() => void remove(file.id)} aria-label={`Delete ${file.fileName}`}><Trash2 aria-hidden /></Button>}
              </div>
              {file.url && file.mimeType === "application/pdf" && (
                <details className="mt-2 text-sm text-fg-secondary">
                  <summary className="cursor-pointer text-accent">Preview PDF</summary>
                  <iframe src={file.url} title={`PDF preview: ${file.fileName}`} loading="lazy" className="mt-2 h-96 w-full rounded-control border border-glass-border" />
                  <p className="mt-1 text-xs text-muted">If the preview is unavailable, open the file using its name above.</p>
                </details>
              )}
              {file.url && file.mimeType.startsWith("image/") && (
                // Local blob URLs are rendered directly by the browser.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={file.url} alt={file.fileName} loading="lazy" className="mt-3 max-h-64 w-full rounded-control object-contain" />
              )}
              {file.url && file.mimeType === "video/mp4" && <video src={file.url} controls preload="metadata" className="mt-3 max-h-64 w-full rounded-control" />}
            </li>
          ))}
        </ul>
      )}
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <Button variant="ghost" size="sm" className="self-start" disabled={busy} onClick={() => setAttempt((value) => value + 1)}>Refresh files</Button>
      {editable && attachments !== null && (
        <AttachmentPicker files={[]} onSelect={(files) => void add(files)} onRemove={() => {}} disabled={busy || attachments.length >= 5} />
      )}
      {busy && <p role="status" className="text-xs text-muted">Saving files…</p>}
    </section>
  );
}
