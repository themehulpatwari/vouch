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
const PROFESSOR_REFRESH_MS = 15_000;

const lists = new Map<string, MomentsState>();
const subscriptions = new Map<string, { listeners: Set<() => void>; stop: () => void }>();
const latestLoads = new Map<string, symbol>();
const deletedMomentIds = new Set<string>();

const keyFor = (email: string, view: Side) => `${view}:${email}`;
const read = (key: string) => lists.get(key) ?? INITIAL;

function write(key: string, next: MomentsState) {
  // A list request already in flight can still return a just-deleted moment.
  const moments = next.moments.filter((moment) => !deletedMomentIds.has(moment.id));
  lists.set(key, { ...next, moments });
  subscriptions.get(key)?.listeners.forEach((listener) => listener());
}

function setMoments(key: string, update: (moments: MomentRecord[]) => MomentRecord[]) {
  const current = read(key);
  write(key, { ...current, moments: update(current.moments).toSorted(byNewest) });
}

async function load(key: string, view: Side) {
  const request = Symbol();
  latestLoads.set(key, request);
  try {
    const moments = await apiFetch<MomentRecord[]>(`/api/moments?as=${view}`);
    if (latestLoads.get(key) === request) {
      write(key, { moments: moments.toSorted(byNewest), loaded: true, error: null });
    }
  } catch (error) {
    if (latestLoads.get(key) === request) {
      write(key, { ...read(key), loaded: true, error: errorMessage(error) });
    }
  } finally {
    if (latestLoads.get(key) === request) latestLoads.delete(key);
  }
}

function subscribe(key: string, view: Side, listener: () => void) {
  let subscription = subscriptions.get(key);
  if (!subscription) {
    const onVisible = () => {
      if (document.visibilityState === "visible") void load(key, view);
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = view === "professor" ? window.setInterval(() => {
      if (!latestLoads.has(key)) onVisible();
    }, PROFESSOR_REFRESH_MS) : undefined;
    subscription = {
      listeners: new Set(),
      stop: () => {
        window.clearInterval(timer);
        document.removeEventListener("visibilitychange", onVisible);
      },
    };
    subscriptions.set(key, subscription);
    void load(key, view);
  }

  const { listeners, stop } = subscription;
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stop();
      subscriptions.delete(key);
      latestLoads.delete(key);
    }
  };
}

/**
 * The moments a user logged (as student) or was asked to vouch for (as professor), newest
 * first, plus whether they've loaded. The backend picks them by the signed-in account; the
 * email only keeps each account's list separate.
 */
export function useMoments(email: string, view: Side): MomentsState {
  const key = keyFor(email, view);
  const sub = useCallback((listener: () => void) => subscribe(key, view, listener), [key, view]);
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
  /** Checked supporting links (lib/moment-links.ts linksToSave) */
  links?: string[];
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
      links: input.links ?? [],
    }),
  });
  setMoments(keyFor(student.email, "student"), (moments) => [record, ...moments]);
  return record;
}

export async function deleteMoment(id: string) {
  await apiFetch<null>(`/api/moments/${encodeURIComponent(id)}`, { method: "DELETE" });
  deletedMomentIds.add(id);
  for (const [key, state] of lists) {
    if (state.moments.some((moment) => moment.id === id)) write(key, state);
  }
}

/**
 * A professor confirms or declines a request, or Undo puts it back to pending. The change
 * shows right away; if the backend refuses it, it's rolled back and this throws.
 */
export async function setMomentStatus(id: string, status: MomentStatus) {
  const before = [...lists].flatMap(([key, { moments }]) => {
    const moment = moments.find((item) => item.id === id);
    return moment ? [{ key, status: moment.status }] : [];
  });
  const replace = (next: (m: MomentRecord, previous: MomentStatus) => MomentRecord) => {
    before.forEach(({ key, status: previous }) => {
      setMoments(key, (moments) => moments.map((m) => (m.id === id ? next(m, previous) : m)));
    });
  };

  replace((m) => ({ ...m, status }));
  try {
    const saved = await apiFetch<MomentRecord>(`/api/moments/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    replace(() => saved);
  } catch (error) {
    replace((moment, previous) => moment.status === status ? { ...moment, status: previous } : moment);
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
