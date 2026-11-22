"use client";

// Student profiles, stored by the backend (backend/routes/profiles.py, docs in
// backend/docs/profiles.md): the signed-in student's own profile, the read-only view a
// professor gets, and the public page anyone with the share link can open.

import { useCallback, useEffect, useState } from "react";

import { ApiError, apiFetch } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import type { Profile, ProfileEdit, PublicProfile, StudentProfile } from "@/lib/types";

/** The fields every profile response has in common, which ProfileDetails shows */
export type ProfileFields = {
  major?: string | null;
  bio?: string | null;
  /** Month, e.g. "2027-05" */
  graduationDate?: string | null;
  linkedinUrl?: string | null;
  githubUrl?: string | null;
};

/** The edit form's fields, as typed */
export type ProfileForm = {
  major: string;
  bio: string;
  graduationDate: string;
  linkedinUrl: string;
  githubUrl: string;
};

export const PROFILE_LIMITS = { major: 100, bio: 500, link: 200 } as const;

export type Resource<T> = {
  data: T | null;
  /** False until the first response (or failure) */
  loaded: boolean;
  error: string | null;
  /** The backend answered 404 */
  notFound: boolean;
};

type Loaded<T> = { path: string; data: T | null; error: string | null; notFound: boolean };

/** GETs `path` from the backend, and again if `path` changes. */
function useResource<T>(path: string): Resource<T> & { replace: (data: T) => void } {
  const [state, setState] = useState<Loaded<T> | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<T>(path)
      .then((data) => {
        if (!cancelled) setState({ path, data, error: null, notFound: false });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const notFound = error instanceof ApiError && error.status === 404;
        setState({ path, data: null, error: notFound ? null : errorMessage(error), notFound });
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  const replace = useCallback((data: T) => setState({ path, data, error: null, notFound: false }), [path]);
  // A response for an earlier path doesn't count
  const current = state?.path === path ? state : null;
  return {
    data: current?.data ?? null,
    loaded: current !== null,
    error: current?.error ?? null,
    notFound: current?.notFound ?? false,
    replace,
  };
}

/** The signed-in user's own profile (GET /api/profiles/me). */
export function useMyProfile() {
  return useResource<Profile>("/api/profiles/me");
}

/**
 * A student's profile, for a professor that student has sent a moment to
 * (GET /api/profiles/students/{email}). notFound for anyone else.
 */
export function useStudentProfile(email: string) {
  return useResource<StudentProfile>(`/api/profiles/students/${encodeURIComponent(normalize(email))}`);
}

/** A student's public page (GET /api/profiles/public/{shareToken}). No sign-in needed. */
export function usePublicProfile(shareToken: string) {
  return useResource<PublicProfile>(`/api/profiles/public/${encodeURIComponent(shareToken)}`);
}

export function formFrom(profile: Profile): ProfileForm {
  return {
    major: profile.major ?? "",
    bio: profile.bio ?? "",
    graduationDate: profile.graduationDate ?? "",
    linkedinUrl: profile.linkedinUrl ?? "",
    githubUrl: profile.githubUrl ?? "",
  };
}

/** Only the fields the form changes, so only those are sent. "" clears a field. */
export function changesFrom(profile: Profile, form: ProfileForm): ProfileEdit {
  const changes: ProfileEdit = {};
  for (const key of Object.keys(form) as (keyof ProfileForm)[]) {
    const value = form[key].trim();
    if (value !== (profile[key] ?? "")) changes[key] = value || null;
  }
  return changes;
}

/**
 * Saves the signed-in user's profile and returns it as the backend now has it. Throws
 * ApiError with the backend's message, e.g. for a LinkedIn field with another site's link.
 */
export function saveMyProfile(changes: ProfileEdit) {
  return apiFetch<Profile>("/api/profiles/me", { method: "PATCH", body: JSON.stringify(changes) });
}

/** The public page for a share token, e.g. https://vouch.app/p/3c9a… */
export function profileShareUrl(shareToken: string) {
  return `${window.location.origin}/p/${shareToken}`;
}

/** "2027-05" → "May 2027", or null if it isn't a month */
export function formatGraduation(month: string | null | undefined) {
  if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return null;
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${month}-01T00:00:00Z`));
}

/** The link, if it's http(s), so a stored value can never become a javascript: href */
export function safeProfileUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

function normalize(email: string) {
  // Route params can arrive still percent-encoded (dat%40umass.edu)
  let decoded = email;
  try {
    decoded = decodeURIComponent(email);
  } catch {}
  return decoded.trim().toLowerCase();
}

export function studentProfileHref(email: string) {
  return `/professor/students/${encodeURIComponent(email.trim().toLowerCase())}`;
}
