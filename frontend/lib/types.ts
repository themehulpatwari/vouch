export type Role = "student" | "professor";

export type TileColor = "blue" | "green" | "amber" | "purple";

export type MomentType = "presentation" | "discussion" | "grade" | "meeting" | "tutoring";

export type MomentStatus = "confirmed" | "pending";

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
