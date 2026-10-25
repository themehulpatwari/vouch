// Moments and vouch requests. Until the backend has endpoints for them, the list lives in this
// browser's localStorage, so a request a student sends shows up when you sign in as that professor
// in the same browser. To go live, swap the bodies of these functions for apiFetch() calls; the
// signatures are already async.

import { useSyncExternalStore } from "react";

import { isUniversityEmail, normalizeEmail } from "@/lib/auth";
import { UNIVERSITY_EMAIL_DOMAIN } from "@/lib/supabase";
import type { CurrentUser, MomentRecord, MomentStatus, MomentType } from "@/lib/types";

const STORAGE_KEY = "vouch.moments";
const listeners = new Set<() => void>();
let cache: MomentRecord[] | null = null;

// Kept sorted newest first, so readers never sort
const byNewest = (a: MomentRecord, b: MomentRecord) => b.date.localeCompare(a.date);
const EMPTY: MomentRecord[] = [];

function read(): MomentRecord[] {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    cache = raw ? (JSON.parse(raw) as MomentRecord[]).toSorted(byNewest) : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(next: MomentRecord[]) {
  cache = next.toSorted(byNewest);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage blocked: changes last until the tab closes
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed the list
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * The moments a user logged (as student) or was asked to vouch for (as professor), newest first.
 * Re-renders when one is added or resolved. With a real API, this filter moves to the server.
 */
export function useMomentsFor(email: string, as: "student" | "professor") {
  const moments = useSyncExternalStore(subscribe, read, () => EMPTY);
  return moments.filter((m) => (as === "student" ? m.studentEmail : m.professorEmail) === email);
}

type NewMoment = {
  title: string;
  type: MomentType;
  courseCode: string;
  /** ISO date, e.g. "2026-10-07" */
  date: string;
  description: string;
  professorEmail: string;
};

/** A student logs a moment and asks a professor to vouch for it. Throws if the professor email is unusable. */
export async function createVouchRequest(student: CurrentUser, input: NewMoment): Promise<MomentRecord> {
  const professorEmail = normalizeEmail(input.professorEmail);
  if (!isUniversityEmail(professorEmail)) throw new Error(`Use the professor's @${UNIVERSITY_EMAIL_DOMAIN} email.`);
  if (professorEmail === student.email) throw new Error("You can't vouch for your own moment. Pick a professor.");
  const record: MomentRecord = {
    id: crypto.randomUUID(),
    title: input.title.trim(),
    type: input.type,
    courseCode: input.courseCode,
    date: input.date,
    description: input.description.trim() || undefined,
    status: "pending",
    studentName: student.name,
    studentEmail: student.email,
    professorEmail,
    // No professor directory yet, so the email's local part stands in for the name
    professorName: professorEmail.split("@")[0],
  };
  write([record, ...read()]);
  return record;
}

/** A professor confirms or declines a request, or Undo puts it back to pending */
export async function setMomentStatus(id: string, status: MomentStatus) {
  write(read().map((m) => (m.id === id ? { ...m, status } : m)));
}
