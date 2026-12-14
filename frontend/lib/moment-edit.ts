// A student editing a moment they logged (PATCH /api/moments/{id} in backend/routes/moments.py,
// docs in backend/docs/moments.md). Editing a confirmed or declined moment sends it back to
// pending on the backend, so the professor approves the new version.

import { apiFetch } from "@/lib/api";
import { isUniversityEmail, normalizeEmail } from "@/lib/auth";
import { linksToSave, typedLinks } from "@/lib/moment-links";
import { UNIVERSITY_EMAIL_DOMAIN } from "@/lib/supabase";
import type { MomentRecord, MomentType } from "@/lib/types";

/** The edit form's fields, as typed */
export type MomentForm = {
  title: string;
  type: MomentType;
  courseCode: string;
  /** ISO date, e.g. "2026-10-07" */
  date: string;
  description: string;
  professorEmail: string;
  /** As typed, blanks included */
  links: string[];
};

/** Only the fields that changed. A null description clears it, and links replace the whole list. */
export type MomentChanges = Partial<Omit<MomentForm, "description">> & { description?: string | null };

export function formFrom(moment: MomentRecord): MomentForm {
  return {
    title: moment.title,
    type: moment.type,
    courseCode: moment.courseCode,
    date: moment.date,
    description: moment.description ?? "",
    professorEmail: moment.professorEmail ?? "",
    links: [...(moment.links ?? [])],
  };
}

// "cs  320" and "CS 320" are the same course to the backend
const sameCourse = (a: string, b: string) =>
  a.trim().replace(/\s+/g, " ").toUpperCase() === b.trim().replace(/\s+/g, " ").toUpperCase();

/** What the form changes about the moment, so only those fields are sent */
export function changesFrom(moment: MomentRecord, form: MomentForm): MomentChanges {
  const changes: MomentChanges = {};
  const title = form.title.trim();
  const description = form.description.trim();
  const professorEmail = normalizeEmail(form.professorEmail);

  if (title !== moment.title) changes.title = title;
  if (form.type !== moment.type) changes.type = form.type;
  if (!sameCourse(form.courseCode, moment.courseCode)) changes.courseCode = form.courseCode.trim();
  if (form.date !== moment.date) changes.date = form.date;
  if (description !== (moment.description ?? "")) changes.description = description || null;
  if (professorEmail !== normalizeEmail(moment.professorEmail ?? "")) changes.professorEmail = professorEmail;
  const links = typedLinks(form.links);
  const before = moment.links ?? [];
  if (links.length !== before.length || links.some((link, i) => link !== before[i])) changes.links = links;
  return changes;
}

/**
 * Saves a student's edit and returns the moment as the backend now has it. Throws if the new
 * professor email is unusable, or the backend refuses the edit.
 */
export async function editMoment(id: string, changes: MomentChanges): Promise<MomentRecord> {
  if (changes.professorEmail !== undefined && !isUniversityEmail(changes.professorEmail)) {
    throw new Error(`Use the professor's @${UNIVERSITY_EMAIL_DOMAIN} email.`);
  }
  if (changes.links !== undefined) linksToSave(changes.links);
  const saved = await apiFetch<MomentRecord>(`/api/moments/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
  // The shared moment lists (lib/data/moments.ts) reload when the tab becomes visible, so
  // this nudges every open list to pick up the edit
  document.dispatchEvent(new Event("visibilitychange"));
  return saved;
}
