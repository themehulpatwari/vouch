import { BookOpen, ChevronRight, CircleCheck, Clock, FileText, Plus } from "lucide-react";
import Link from "next/link";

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
import type { Moment, StudentCourse } from "@/lib/types";

const VISIBLE_MOMENTS = 4;

/** Staggered entrance: each card rises in a little after the one before it */
function rise(order: number) {
  return {
    className: "animate-rise motion-reduce:animate-none",
    style: { animationDelay: `${80 + order * 70}ms` },
  };
}

type StudentDashboardProps = {
  firstName: string;
  fullName: string;
  stats: { moments: number; pending: number; confirmed: number };
  moments: Moment[];
  courses: StudentCourse[];
};

// No interactive state yet, so this stays a server component.
// Add "use client" here once moments can be logged or filtered in place.
export function StudentDashboard({ firstName, fullName, stats, moments, courses }: StudentDashboardProps) {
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
            {/* TODO: open the log-a-moment flow once it exists */}
            <Link href="/student/moments" className={buttonStyles()}>
              <Plus strokeWidth={2} aria-hidden />
              Log a Moment
            </Link>
            <Avatar name={fullName} />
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
                <MomentRow key={moment.id} moment={moment} href="/student/moments" />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={FileText}
              color="blue"
              title="No moments yet"
              description="Log what you do in class, office hours, or projects so a professor can confirm it."
              action={
                <Link href="/student/moments" className={buttonStyles({ size: "sm" })}>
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
