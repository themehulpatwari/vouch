// Placeholder data until the backend exposes these endpoints. Keep the shapes in lib/types.ts,
// so swapping this for a fetch only changes app/student/(app)/dashboard/page.tsx.

import type { Moment, StudentCourse } from "@/lib/types";

export const student = { firstName: "Dat", fullName: "Dat Nguyen" };

export const studentStats = {
  moments: 12,
  pending: 2,
  confirmed: 8,
};

export const recentMoments: Moment[] = [
  {
    id: "m1",
    title: "Final Project Presentation",
    type: "presentation",
    courseCode: "CS 320",
    date: "2026-10-07",
    status: "confirmed",
  },
  {
    id: "m2",
    title: "Office Hours Discussion",
    type: "discussion",
    courseCode: "CS 320",
    date: "2026-09-28",
    status: "pending",
  },
  {
    id: "m3",
    title: "Midterm Grade",
    type: "grade",
    courseCode: "CS 311",
    date: "2026-09-15",
    status: "confirmed",
  },
  {
    id: "m4",
    title: "Sprint 1 Meeting",
    type: "meeting",
    courseCode: "CS 320",
    date: "2026-09-10",
    status: "confirmed",
  },
];

export const studentCourses: StudentCourse[] = [
  {
    id: "c1",
    code: "CS 320",
    name: "Software Engineering",
    term: "Fall 2026",
    momentCount: 5,
    vouchers: [{ name: "Marius" }, { name: "Sarah Kim" }],
  },
  {
    id: "c2",
    code: "CS 311",
    name: "Data Structures",
    term: "Fall 2026",
    momentCount: 4,
    vouchers: [{ name: "Ana Lopez" }],
  },
  {
    id: "c3",
    code: "CS 250",
    name: "Discrete Mathematics",
    term: "Fall 2026",
    momentCount: 3,
    vouchers: [{ name: "Grace Hall" }],
  },
];
