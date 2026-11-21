"use client";

import { BookOpen, ChevronRight, CircleCheck, Clock, FileText, Plus } from "lucide-react";
import Link from "next/link";

import { useCurrentUser } from "@/components/auth/AuthGate";
import { CourseRow } from "@/components/domain/CourseRow";
import { MomentRow } from "@/components/domain/MomentRow";
import { TopBar } from "@/components/layout/TopBar";
import { Avatar, AvatarStack } from "@/components/ui/Avatar";
import { buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatCard } from "@/components/ui/StatCard";
import { ViewAllLink } from "@/components/ui/ViewAllLink";
import { pluralize } from "@/lib/format";
import { useMomentsFor } from "@/lib/data/moments";
import type { StudentCourse } from "@/lib/types";

const VISIBLE_MOMENTS = 4;

/** Staggered entrance: each card rises in a little after the one before it */
function rise(order: number) {
  return {
    className: "animate-rise motion-reduce:animate-none",
    style: { animationDelay: `${80 + order * 70}ms` },
  };
}

// No course data until the backend has it, so the courses card shows its empty state
const courses: StudentCourse[] = [];

// Client component so it can read the signed-in user and their moments
export function StudentDashboard() {
  const user = useCurrentUser();
  const firstName = user.name.split(" ")[0];
  const moments = useMomentsFor(user.email, "student");
  const stats = {
    moments: moments.length,
    pending: moments.filter((m) => m.status === "pending").length,
    confirmed: moments.filter((m) => m.status === "confirmed").length,
  };

  return (
    <>
      <TopBar
        title={
          <>
            Welcome back,{" "}
            <span className="bg-linear-to-r from-accent to-tile-blue bg-clip-text text-transparent">
              {firstName}
            </span>
            ! 👋
          </>
        }
        subtitle="Keep track of your courses, moments, and recommendation requests."
        actions={
          <>
            <Link href="/student/moments/new" className={buttonStyles()}>
              <Plus strokeWidth={2} aria-hidden />
              Log a Moment
            </Link>
            <Link href="/student/profile" aria-label="View my profile" className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
              <Avatar name={user.name} src={user.avatarUrl} />
            </Link>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          {...rise(0)}
          icon={BookOpen}
          color="green"
          value={courses.length}
          label="Courses"
          sublabel="Active this semester"
        />
        <StatCard
          {...rise(1)}
          icon={FileText}
          color="blue"
          value={stats.moments}
          label="Moments"
          sublabel="Total logged"
        />
        <StatCard
          {...rise(2)}
          icon={Clock}
          color="amber"
          value={stats.pending}
          label="Pending"
          sublabel="Awaiting confirmation"
        />
        <StatCard
          {...rise(3)}
          icon={CircleCheck}
          color="green"
          value={stats.confirmed}
          label="Confirmed"
          sublabel="Confirmed moments"
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1.15fr_1fr]">
        <SectionCard
          {...rise(4)}
          title="Recent Moments"
          action={<ViewAllLink href="/student/moments" />}
        >
          {moments.length > 0 ? (
            <div className="flex flex-col gap-2">
              {moments.slice(0, VISIBLE_MOMENTS).map((moment) => (
                <MomentRow
                  key={moment.id}
                  moment={moment}
                  href={`/student/moments/${moment.id}`}
                  commentCount={moment.commentCount}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={FileText}
              color="blue"
              title="No moments yet"
              description="Log what you do in class, office hours, or projects so a professor can confirm it."
              action={
                <Link href="/student/moments/new" className={buttonStyles({ size: "sm" })}>
                  <Plus strokeWidth={2} aria-hidden />
                  Log your first moment
                </Link>
              }
            />
          )}
        </SectionCard>

        <SectionCard
          {...rise(5)}
          title="My Courses"
          action={<ViewAllLink href="/student/courses" label="Add Course" />}
        >
          {courses.length > 0 ? (
            <div className="flex flex-col gap-2">
              {courses.map((course, i) => (
                <CourseRow
                  key={course.id}
                  course={course}
                  index={i}
                  href="/student/courses"
                  trailing={
                    <>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <p className="text-xs text-muted tabular-nums">
                          {pluralize(course.momentCount, "moment")}
                        </p>
                        <AvatarStack people={course.vouchers} />
                      </div>
                      <ChevronRight size={16} strokeWidth={1.75} aria-hidden className="shrink-0 text-subtle" />
                    </>
                  }
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={BookOpen}
              color="green"
              title="No courses yet"
              description="Add the courses you're taking to start logging moments in them."
            />
          )}
        </SectionCard>
      </div>
    </>
  );
}
