// Moments and vouch requests, stored by the backend (backend/routes/moments.py, docs in
// backend/docs/moments.md). Each list is cached per account so pages share it, and reloaded
// whenever a page showing it opens or the tab regains focus.

import { useCallback, useSyncExternalStore } from "react";

import { apiFetch } from "@/lib/api";
import { isUniversityEmail, normalizeEmail } from "@/lib/auth";
import { errorMessage } from "@/lib/format";
import { UNIVERSITY_EMAIL_DOMAIN } from "@/lib/supabase";
import type { CurrentUser, MomentRecord, MomentStatus, MomentType } from "@/lib/types";

type Side = "student" | "professor";

export type MomentsState = {
  moments: MomentRecord[];
  /** False until the first response (or failure) for this list */
  loaded: boolean;
  error: string | null;
};

// Kept sorted newest first, so readers never sort
const byNewest = (a: MomentRecord, b: MomentRecord) => b.date.localeCompare(a.date);
const EMPTY: MomentRecord[] = [];
const INITIAL: MomentsState = { moments: EMPTY, loaded: false, error: null };

const lists = new Map<string, MomentsState>();
const listeners = new Map<string, Set<() => void>>();

const keyFor = (email: string, as: Side) => `${as}:${email}`;
const read = (key: string) => lists.get(key) ?? INITIAL;

function write(key: string, next: MomentsState) {
  lists.set(key, next);
  listeners.get(key)?.forEach((listener) => listener());
}

function setMoments(key: string, update: (moments: MomentRecord[]) => MomentRecord[]) {
  const current = read(key);
  write(key, { ...current, moments: update(current.moments).toSorted(byNewest) });
}

async function load(key: string, as: Side) {
  try {
    const moments = await apiFetch<MomentRecord[]>(`/api/moments?as=${as}`);
    write(key, { moments: moments.toSorted(byNewest), loaded: true, error: null });
  } catch (error) {
    write(key, { ...read(key), loaded: true, error: errorMessage(error) });
  }
}

function subscribe(key: string, as: Side, listener: () => void) {
  let set = listeners.get(key);
  if (!set) listeners.set(key, (set = new Set()));
  set.add(listener);
  // First page showing this list: fetch fresh data
  if (set.size === 1) void load(key, as);

  // Back to the tab: pick up anything confirmed or sent in the meantime
  const onVisible = () => {
    if (document.visibilityState === "visible") void load(key, as);
  };
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    set.delete(listener);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

/**
 * The moments a user logged (as student) or was asked to vouch for (as professor), newest
 * first, plus whether they've loaded. The backend picks them by the signed-in account; the
 * email only keeps each account's list separate.
 */
export function useMoments(email: string, as: Side): MomentsState {
  const key = keyFor(email, as);
  const sub = useCallback((listener: () => void) => subscribe(key, as, listener), [key, as]);
  return useSyncExternalStore(sub, () => read(key), () => INITIAL);
}

/** Just the list from useMoments. Empty until it loads. */
export function useMomentsFor(email: string, as: Side) {
  return useMoments(email, as).moments;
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

/**
 * A student logs a moment and asks a professor to vouch for it. Throws if the professor email
 * is unusable, or the backend refuses it (e.g. that email isn't an approved professor yet).
 */
export async function createVouchRequest(student: CurrentUser, input: NewMoment): Promise<MomentRecord> {
  const professorEmail = normalizeEmail(input.professorEmail);
  if (!isUniversityEmail(professorEmail)) throw new Error(`Use the professor's @${UNIVERSITY_EMAIL_DOMAIN} email.`);

  const record = await apiFetch<MomentRecord>("/api/moments", {
    method: "POST",
    body: JSON.stringify({
      title: input.title.trim(),
      type: input.type,
      courseCode: input.courseCode,
      date: input.date,
      description: input.description.trim() || undefined,
      professorEmail,
    }),
  });
  setMoments(keyFor(student.email, "student"), (moments) => [record, ...moments]);
  return record;
}

/**
 * A professor confirms or declines a request, or Undo puts it back to pending. The change
 * shows right away; if the backend refuses it, it's rolled back and this throws.
 */
export async function setMomentStatus(id: string, status: MomentStatus) {
  const keys = [...lists.keys()].filter((k) => read(k).moments.some((m) => m.id === id));
  const before = new Map(keys.map((k) => [k, read(k).moments]));
  const replace = (next: (m: MomentRecord) => MomentRecord) =>
    keys.forEach((k) => setMoments(k, (moments) => moments.map((m) => (m.id === id ? next(m) : m))));

  replace((m) => ({ ...m, status }));
  try {
    const saved = await apiFetch<MomentRecord>(`/api/moments/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    replace(() => saved);
  } catch (error) {
    before.forEach((moments, k) => setMoments(k, () => moments));
    throw error;
  }
}

/**
 * Keeps a moment's commentCount in step with its thread, in every cached list that has it,
 * so the count on a row is right after posting (or after loading newer comments).
 */
export function setCommentCount(id: string, count: number) {
  for (const key of lists.keys()) {
    if (read(key).moments.some((m) => m.id === id && m.commentCount !== count)) {
      setMoments(key, (moments) => moments.map((m) => (m.id === id ? { ...m, commentCount: count } : m)));
    }
  }
}
