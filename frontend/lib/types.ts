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
