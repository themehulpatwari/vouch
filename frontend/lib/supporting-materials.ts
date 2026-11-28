import type { LocalAttachmentRecord } from "@/lib/types";

export const MAX_FILES = 5;
// Same as shared attachments (lib/moment-attachments.ts), so students see one limit
export const MAX_FILE_MB = 4;
export const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
export const FILE_ACCEPT = ".pdf,.png,.jpg,.jpeg,.mp4,application/pdf,image/png,image/jpeg,video/mp4";

export function validateFiles(files: File[], existingCount = 0) {
  if (files.length + existingCount > MAX_FILES) throw new Error("Attach up to 5 files per moment.");
  for (const file of files) {
    if (!/\.(pdf|png|jpe?g|mp4)$/i.test(file.name)) {
      throw new Error(`${file.name}: choose a PDF, PNG, JPEG or MP4 file.`);
    }
    if (file.size === 0) throw new Error(`${file.name} is empty.`);
    if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name} is too large (${MAX_FILE_MB} MB max).`);
  }
}

export function fileSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Frontend-only adapter. IndexedDB keeps file blobs across reloads without sending
// attachments or links to the API. Replace this adapter when backend integration is assigned.
type StoredFile = Omit<LocalAttachmentRecord, "url"> & { blob: Blob };
export type SupportingMaterials = { momentId: string; links: string[]; files: StoredFile[] };
const STORE = "materials";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("vouch-moment-materials", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "momentId" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("Can't open local attachment storage."));
    request.onblocked = () => reject(new Error("Close other Vouch tabs and try saving again."));
  });
}

export async function getSupportingMaterials(momentId: string): Promise<SupportingMaterials> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, "readonly");
    const request = transaction.objectStore(STORE).get(momentId);
    transaction.oncomplete = () => {
      db.close();
      resolve(request.result ?? { momentId, links: [], files: [] });
    };
    transaction.onabort = () => {
      db.close();
      reject(new Error("Can't read files saved in this browser."));
    };
  });
}

async function updateMaterials(momentId: string, update: (current: SupportingMaterials) => SupportingMaterials): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    const store = transaction.objectStore(STORE);
    const request = store.get(momentId);
    let updateError: unknown;
    request.onsuccess = () => {
      try {
        store.put(update(request.result ?? { momentId, links: [], files: [] }));
      } catch (error) {
        updateError = error;
        transaction.abort();
      }
    };
    transaction.oncomplete = () => {
      db.close();
      resolve();
    };
    transaction.onabort = () => {
      db.close();
      reject(updateError ?? new Error("Couldn't save files locally. Your browser storage may be full or unavailable."));
    };
  });
}

function storedFiles(files: File[]): StoredFile[] {
  const mimeTypes: Record<string, string> = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", mp4: "video/mp4" };
  return files.map((file) => ({
    id: crypto.randomUUID(),
    fileName: file.name,
    mimeType: mimeTypes[file.name.split(".").pop()!.toLowerCase()],
    sizeBytes: file.size,
    createdAt: new Date().toISOString(),
    blob: file.slice(0, file.size, mimeTypes[file.name.split(".").pop()!.toLowerCase()]),
  }));
}

export function saveSupportingMaterials(momentId: string, links: string[], files: File[]) {
  validateFiles(files);
  if (links.length > 5 || links.some((link) => !supportingLink(link))) throw new Error("Use up to 5 valid HTTP(S) links.");
  return updateMaterials(momentId, () => ({ momentId, links, files: storedFiles(files) }));
}

export function addAttachments(momentId: string, files: File[]) {
  return updateMaterials(momentId, (current) => {
    validateFiles(files, current.files.length);
    return { ...current, files: [...current.files, ...storedFiles(files)] };
  });
}

export function deleteAttachment(momentId: string, attachmentId: string) {
  return updateMaterials(momentId, (current) => ({ ...current, files: current.files.filter((file) => file.id !== attachmentId) }));
}

/** Only HTTP(S) links can be saved or opened from a moment. */
export function supportingLink(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return ["http:", "https:"].includes(url.protocol) && url.href.length <= 2048 ? url.href : null;
  } catch {
    return null;
  }
}
