"use client";

import { useCallback, useSyncExternalStore } from "react";

export type StudentProfile = {
  bio: string;
  graduationDate: string;
  linkedinUrl: string;
  githubUrl: string;
  websiteUrl: string;
};

export const EMPTY_PROFILE: StudentProfile = {
  bio: "", graduationDate: "", linkedinUrl: "", githubUrl: "", websiteUrl: "",
};
const EVENT = "vouch:student-profile";
const keyFor = (email: string) => `vouch:student-profile:v1:${email.trim().toLowerCase()}`;

export function safeProfileUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

function read(email: string) {
  try { return localStorage.getItem(keyFor(email)); } catch { return null; }
}

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(EVENT, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(EVENT, listener);
  };
}

/** Local preview only; no profile API calls or cross-device syncing. */
export function useStudentProfile(email: string): StudentProfile {
  const snapshot = useSyncExternalStore(subscribe, useCallback(() => read(email), [email]), () => null);
  try {
    const parsed: unknown = snapshot ? JSON.parse(snapshot) : null;
    if (!parsed || typeof parsed !== "object") return EMPTY_PROFILE;
    const record = parsed as Record<string, unknown>;
    const fields = { ...EMPTY_PROFILE };
    for (const key of Object.keys(fields) as (keyof StudentProfile)[]) {
      if (typeof record[key] === "string") {
        fields[key] = record[key];
      }
    }
    return fields;
  } catch { return EMPTY_PROFILE; }
}

export function saveStudentProfile(email: string, profile: StudentProfile) {
  localStorage.setItem(keyFor(email), JSON.stringify(profile));
  window.dispatchEvent(new Event(EVENT));
}

export function studentProfileHref(email: string) {
  return `/professor/students/${encodeURIComponent(email.trim().toLowerCase())}`;
}
