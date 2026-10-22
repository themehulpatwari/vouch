// Placeholder data until the backend exposes these endpoints. Keep the shapes in lib/types.ts,
// so swapping this for a fetch only changes app/professor/(app)/dashboard/page.tsx.

import type { Course, PendingConfirmation } from "@/lib/types";

export const professor = { name: "Marius" };

export const professorStats = {
  students: 18,
  confirmed: 42,
  requests: 5,
};

export const pendingConfirmations: PendingConfirmation[] = [
  {
    id: "m1",
    title: "Final Project Presentation",
    type: "presentation",
    studentName: "Dat Nguyen",
    courseCode: "CS 320",
    date: "2026-10-07",
  },
  {
    id: "m2",
    title: "Office Hours Discussion",
    type: "discussion",
    studentName: "Sarah Kim",
    courseCode: "CS 320",
    date: "2026-10-05",
  },
  {
    id: "m3",
    title: "Homework Help",
    type: "tutoring",
    studentName: "John Lee",
    courseCode: "CS 311",
    date: "2026-10-03",
  },
  {
    id: "m4",
    title: "Sprint 1 Contribution",
    type: "meeting",
    studentName: "Emily Tran",
    courseCode: "CS 320",
    date: "2026-09-28",
  },
  {
    id: "m5",
    title: "Midterm Review Session",
    type: "discussion",
    studentName: "Alex Chen",
    courseCode: "CS 250",
    date: "2026-09-24",
  },
  {
    id: "m6",
    title: "Proof Writing Workshop",
    type: "presentation",
    studentName: "Priya Shah",
    courseCode: "CS 250",
    date: "2026-09-21",
  },
];

export const professorCourses: Course[] = [
  { id: "c1", code: "CS 320", name: "Software Engineering", term: "Fall 2026", studentCount: 12, momentCount: 28 },
  { id: "c2", code: "CS 311", name: "Data Structures", term: "Fall 2026", studentCount: 15, momentCount: 22 },
  { id: "c3", code: "CS 250", name: "Discrete Mathematics", term: "Fall 2026", studentCount: 8, momentCount: 12 },
];
