import type { MomentRecord, MomentStatus } from "@/lib/types";

export type ProfessorMomentStatus = MomentStatus | "reviewed";
export type ProfessorMomentFilters = { query: string; course: string; status: ProfessorMomentStatus };

export const studentKey = (email: string) => email.trim().toLowerCase();
export const courseKey = (course: string) => course.trim().replace(/\s+/g, " ").toUpperCase();

/**
 * SCRUM-33 frontend: filter supplied moments by status, normalized course and
 * case-insensitive partial matches on student name/email, title or course.
 * "reviewed" includes confirmed and declined; results are sorted newest first.
 * This is local display filtering. The data source must enforce professor access.
 */
export function filterProfessorMoments(moments: MomentRecord[], filters: ProfessorMomentFilters) {
  const query = filters.query.trim().toLowerCase();
  return moments.filter((moment) => {
    const statusMatches = filters.status === "reviewed"
      ? moment.status === "confirmed" || moment.status === "declined"
      : moment.status === filters.status;
    return statusMatches
      && (!filters.course || courseKey(moment.courseCode) === filters.course)
      && (!query || [moment.studentName, moment.studentEmail, moment.title, moment.courseCode]
        .some((field) => field.toLowerCase().includes(query)));
  }).toSorted((a, b) => b.date.localeCompare(a.date));
}

export type ProfessorStudent = {
  email: string;
  name: string;
  total: number;
  counts: Record<MomentStatus, number>;
};

/**
 * Build the student panel from the matching moments, with totals by status.
 * Normalized emails distinguish students who share a name; sort by name/email.
 */
export function groupProfessorStudents(moments: MomentRecord[]): ProfessorStudent[] {
  const students = new Map<string, ProfessorStudent>();
  for (const moment of moments) {
    const email = studentKey(moment.studentEmail);
    let student = students.get(email);
    if (!student) {
      student = { email, name: moment.studentName || email, total: 0, counts: { pending: 0, confirmed: 0, declined: 0 } };
      students.set(email, student);
    }
    student.total++;
    student.counts[moment.status]++;
  }
  return [...students.values()].sort((a, b) => a.name.localeCompare(b.name) || a.email.localeCompare(b.email));
}
