export type Role = "student" | "professor";

export type TileColor = "blue" | "green" | "amber" | "purple";

export type MomentType = "presentation" | "discussion" | "grade" | "meeting" | "tutoring";

export type MomentStatus = "confirmed" | "pending" | "declined";

export type Course = {
  id: string;
  code: string;
  name: string;
  term: string;
  studentCount: number;
  momentCount: number;
};

/** A moment as the student who logged it sees it */
export type Moment = {
  id: string;
  title: string;
  type: MomentType;
  courseCode: string;
  /** ISO date, e.g. "2026-10-07" */
  date: string;
  status: MomentStatus;
};

/** A moment plus who logged it and the professor asked to vouch for it (a "vouch request") */
export type MomentRecord = Moment & {
  description?: string;
  studentName: string;
  studentEmail: string;
  professorName: string;
  professorEmail: string;
  commentCount: number;
};

/** A comment on a moment, from its student or the professor asked to vouch for it */
export type CommentRecord = {
  id: string;
  body: string;
  /** ISO timestamp, e.g. "2026-11-12T18:45:49.222093+00:00" */
  createdAt: string;
  /** The three author fields are missing only if the author's account was deleted */
  authorName?: string;
  authorEmail?: string;
  authorRole?: Role;
};

/** A photo or short video the student attached to a moment */
export type AttachmentRecord = {
  id: string;
  fileName: string;
  mimeType: "image/png" | "image/jpeg" | "video/mp4";
  sizeBytes: number;
  /** ISO timestamp */
  createdAt: string;
  /** Signed link that works for an hour. Never store it; list the attachments again instead. */
  url?: string;
};

/** A course in the student's list, with the professors who vouch for their moments in it */
export type StudentCourse = Pick<Course, "id" | "code" | "name" | "term" | "momentCount"> & {
  vouchers: { name: string; src?: string }[];
};

/** A moment a student logged that is waiting for the professor to confirm it */
export type PendingConfirmation = {
  id: string;
  title: string;
  type: MomentType;
  studentName: string;
  courseCode: string;
  /** ISO date, e.g. "2026-10-07" */
  date: string;
};

/** The signed-in user, from the backend's GET /auth/me */
export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
};

/** The signed-in user's profile, from GET /api/profiles/me */
export type Profile = {
  id: string;
  role: "student" | "professor" | "ta" | "uca" | "other";
  email: string;
  fullName: string | null;
  firstName: string;
  avatarUrl: string | null;
  major: string | null;
  bio: string | null;
  /** Month, e.g. "2027-05" */
  graduationDate: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  /** Makes the share link; GET /api/profiles/public/{shareToken} is the public page */
  shareToken: string;
};

/** Fields PATCH /api/profiles/me accepts. Send only the ones being changed; null or "" clears one. */
export type ProfileEdit = Partial<
  Pick<Profile, "major" | "bio" | "graduationDate" | "linkedinUrl" | "githubUrl">
>;

/**
 * A student's profile as a professor they've sent a moment to sees it, from
 * GET /api/profiles/students/{email}. Empty fields are left out.
 */
export type StudentProfile = {
  fullName: string;
  email: string;
  avatarUrl?: string;
  major?: string;
  bio?: string;
  /** Month, e.g. "2027-05" */
  graduationDate?: string;
  linkedinUrl?: string;
  githubUrl?: string;
};

/** A student's read-only page, from GET /api/profiles/public/{shareToken}. No sign-in needed. */
export type PublicProfile = {
  fullName: string;
  avatarUrl?: string;
  major?: string;
  bio?: string;
  /** Month, e.g. "2027-05" */
  graduationDate?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  /** Only moments a professor confirmed, newest first */
  moments: (Omit<Moment, "status"> & { description?: string; professorName?: string })[];
};

/** A supporting file saved only in this browser. */
export type LocalAttachmentRecord = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  /** Temporary object URL for a file stored in this browser. */
  url?: string;
};
