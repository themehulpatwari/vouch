"use client";

import { ArrowLeft, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useCurrentUser } from "@/components/auth/AuthGate";
import { ProfileDetails } from "@/components/domain/StudentProfileScreen";
import { TopBar } from "@/components/layout/TopBar";
import { Avatar } from "@/components/ui/Avatar";
import { buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormMessage } from "@/components/ui/FormMessage";
import { SearchInput } from "@/components/ui/SearchInput";
import { SectionCard } from "@/components/ui/SectionCard";
import { useMoments } from "@/lib/data/moments";
import { normalizeEmail } from "@/lib/auth";
import { studentProfileHref, useStudentProfile } from "@/lib/student-profiles";

export function ProfessorStudents() {
  const user = useCurrentUser();
  const { moments, loaded, error } = useMoments(user.email, "professor");
  const [query, setQuery] = useState("");
  const students = [...new Map(moments.filter((m) => m.studentEmail).map((m) => [normalizeEmail(m.studentEmail), { name: m.studentName, email: normalizeEmail(m.studentEmail) }])).values()]
    .sort((a, b) => a.name.localeCompare(b.name));
  const visible = students.filter((s) => `${s.name} ${s.email}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <TopBar title="My Students" subtitle="View profiles of students who have sent you moments." actions={
        <SearchInput aria-label="Search students" placeholder="Search name or email" value={query} onChange={(e) => setQuery(e.target.value)} />
      } />
      <SectionCard title={`Students (${students.length})`} className="max-w-5xl">
        {error ? <FormMessage tone="error">{error}</FormMessage> : !loaded ? <p role="status" className="text-sm text-muted">Loading students…</p> : visible.length ? (
          <ul className="space-y-3">{visible.map((student) => (
            <li key={student.email} className="flex flex-wrap items-center gap-3 rounded-row border border-glass-border bg-glass-subtle p-4">
              <Avatar name={student.name} />
              <div className="min-w-0 flex-1"><p className="font-medium break-words">{student.name}</p><p className="text-xs break-all text-muted">{student.email}</p></div>
              <Link href={studentProfileHref(student.email)} aria-label={`View ${student.name}'s profile`} className={buttonStyles({ variant: "outline", size: "sm" })}>View profile</Link>
            </li>
          ))}</ul>
        ) : <EmptyState icon={Users} color="blue" title={query ? "No students match your search" : "No students yet"} description={query ? "Try another name or email." : "Students appear here after sending you a moment."} />}
      </SectionCard>
    </>
  );
}

export function ProfessorStudentProfile({ email }: { email: string }) {
  const user = useCurrentUser();
  const { moments, loaded, error } = useMoments(user.email, "professor");
  const profile = useStudentProfile(email);
  const student = moments.find((m) => normalizeEmail(m.studentEmail) === normalizeEmail(email));
  return (
    <>
      <TopBar title="Student Profile" subtitle="Review the student's background and supporting links." actions={
        <Link href="/professor/students" className={buttonStyles({ variant: "outline" })}><ArrowLeft aria-hidden />My Students</Link>
      } />
      <div className="max-w-5xl space-y-5">
        {error ? <FormMessage tone="error">{error}</FormMessage> : !loaded ? <p role="status">Loading student…</p> : !student ? (
          <EmptyState icon={Users} color="blue" title="Student not found" description="You can view students who have sent you a moment." />
        ) : <>
          <p className="text-sm text-muted">Read-only profile preview. Bio, graduation date, and links show changes saved in this browser only; they don’t sync across accounts on other browsers or devices.</p>
          <ProfileDetails name={student.studentName} email={student.studentEmail} profile={profile} />
        </>}
      </div>
    </>
  );
}
