"use client";

import { BookOpen, Check, CircleCheckBig, Clock, CloudOff, FileText, SearchX, Users } from "lucide-react";
import { useRef, useState } from "react";

import { useCurrentUser } from "@/components/auth/AuthGate";
import { ConfirmationRow, ROW_LEAVE_MS } from "@/components/domain/ConfirmationRow";
import { CourseRow } from "@/components/domain/CourseRow";
import { TopBar } from "@/components/layout/TopBar";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { NotificationBell } from "@/components/ui/NotificationBell";
import { SearchInput } from "@/components/ui/SearchInput";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatCard } from "@/components/ui/StatCard";
import { Toast } from "@/components/ui/Toast";
import { ViewAllLink } from "@/components/ui/ViewAllLink";
import { setMomentStatus, useMoments } from "@/lib/data/moments";
import { errorMessage } from "@/lib/format";
import type { Course, PendingConfirmation } from "@/lib/types";

const VISIBLE_PENDING = 4;

/** Staggered entrance: each card rises in a little after the one before it */
function rise(order: number) {
  return {
    className: "animate-rise motion-reduce:animate-none",
    style: { animationDelay: `${80 + order * 70}ms` },
  };
}

// No course or letter-request data until the backend has it, so those show empty / zero
const courses: Course[] = [];
const letterRequests = 0;

type ToastState = { id: number; message: string; undo?: () => void };

export function ProfessorDashboard() {
  const user = useCurrentUser();
  const lastName = user.name.split(" ").at(-1);
  // Vouch requests sent to this professor
  const { moments: mine, loaded, error } = useMoments(user.email, "professor");
  const confirmedCount = mine.filter((m) => m.status === "confirmed").length;
  const studentCount = new Set(mine.map((m) => m.studentEmail)).size;
  // Read live from the list (not the pending copy), so new comments show up on the rows
  const commentCounts = new Map(mine.map((m) => [m.id, m.commentCount]));
  // Pending is copied once it loads, because the list animates rows out before removing them
  const [pending, setPending] = useState<PendingConfirmation[]>([]);
  const [seeded, setSeeded] = useState(false);
  if (loaded && !seeded) {
    setSeeded(true);
    setPending(mine.filter((m) => m.status === "pending"));
  }
  const [leavingIds, setLeavingIds] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<ToastState | null>(null);
  const removalTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  function resolve(item: PendingConfirmation, action: "confirm" | "decline") {
    const index = pending.findIndex((p) => p.id === item.id);

    // Puts the row back where it was, e.g. on Undo or when saving fails
    function restore() {
      clearTimeout(removalTimers.current.get(item.id));
      removalTimers.current.delete(item.id);
      setPending((list) => {
        const rest = list.filter((p) => p.id !== item.id);
        return [...rest.slice(0, index), item, ...rest.slice(index)];
      });
      setLeavingIds((ids) => ids.filter((id) => id !== item.id));
    }

    function save(status: "confirmed" | "declined" | "pending") {
      setMomentStatus(item.id, status).catch((e: unknown) => {
        if (status !== "pending") restore();
        setToast({ id: Date.now(), message: `Couldn't save: ${errorMessage(e)}` });
      });
    }

    save(action === "confirm" ? "confirmed" : "declined");

    setLeavingIds((ids) => [...ids, item.id]);
    removalTimers.current.set(
      item.id,
      setTimeout(() => {
        removalTimers.current.delete(item.id);
        setPending((list) => list.filter((p) => p.id !== item.id));
        setLeavingIds((ids) => ids.filter((id) => id !== item.id));
      }, ROW_LEAVE_MS),
    );

    setToast({
      id: Date.now(),
      message:
        action === "confirm"
          ? `Confirmed ${item.studentName}'s “${item.title}”`
          : `Declined ${item.studentName}'s “${item.title}”`,
      undo: () => {
        save("pending");
        // Undo can land before the collapse finishes, so restore also stops the pending removal
        restore();
        setToast(null);
      },
    });
  }

  const q = query.trim().toLowerCase();
  const matches = (...fields: string[]) => !q || fields.some((f) => f.toLowerCase().includes(q));
  const visiblePending = pending
    .filter((p) => matches(p.title, p.studentName, p.courseCode))
    .slice(0, VISIBLE_PENDING);
  const visibleCourses = courses.filter((c) => matches(c.code, c.name));
  const pendingCount = pending.length - leavingIds.length;

  return (
    <>
      <TopBar
        title={
          <>
            Welcome,{" "}
            <span className="bg-linear-to-r from-accent to-tile-blue bg-clip-text text-transparent">
              Prof. {lastName}
            </span>
          </>
        }
        subtitle="Review and confirm student contributions."
        actions={
          <>
            <SearchInput
              aria-label="Search students, courses, or moments"
              placeholder="Search students, courses, moments"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              shortcut
              className="hidden w-[360px] sm:block"
            />
            <NotificationBell hasUnread={pendingCount > 0} />
            <Avatar name={user.name} src={user.avatarUrl} />
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          {...rise(0)}
          icon={Users}
          color="blue"
          value={studentCount}
          label="Students"
          sublabel="This semester"
        />
        <StatCard
          {...rise(1)}
          icon={Clock}
          color="amber"
          value={pendingCount}
          label="Pending"
          sublabel="Awaiting your review"
        />
        <StatCard
          {...rise(2)}
          icon={Check}
          color="green"
          value={confirmedCount}
          label="Confirmed"
          sublabel="Total confirmed"
        />
        <StatCard
          {...rise(3)}
          icon={FileText}
          color="purple"
          value={letterRequests}
          label="Requests"
          sublabel="For recommendation letters"
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1.15fr_1fr]">
        <SectionCard
          {...rise(4)}
          title={
            <>
              Pending Confirmations
              {pendingCount > 0 && (
                <span
                  key={pendingCount}
                  className="animate-pop rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning tabular-nums ring-1 ring-white/60 ring-inset motion-reduce:animate-none"
                >
                  {pendingCount}
                </span>
              )}
            </>
          }
          action={<ViewAllLink href="/professor/pending" />}
        >
          {visiblePending.length > 0 ? (
            <div className="-mb-2 flex flex-col">
              {visiblePending.map((item) => (
                <ConfirmationRow
                  key={item.id}
                  item={item}
                  leaving={leavingIds.includes(item.id)}
                  commentsHref={`/professor/moments/${item.id}`}
                  commentCount={commentCounts.get(item.id)}
                  onConfirm={(i) => resolve(i, "confirm")}
                  onDecline={(i) => resolve(i, "decline")}
                />
              ))}
            </div>
          ) : q ? (
            <EmptyState
              icon={SearchX}
              color="purple"
              title="No pending moments match your search"
              description={`Nothing for “${query.trim()}”. Try a student name or course code.`}
            />
          ) : error ? (
            <EmptyState
              icon={CloudOff}
              color="amber"
              title="Couldn't load your requests"
              description={error}
            />
          ) : (
            <EmptyState
              icon={CircleCheckBig}
              color="green"
              title="You're all caught up"
              description="No student moments are waiting for your review."
            />
          )}
        </SectionCard>

        <SectionCard
          {...rise(5)}
          title="Your Courses"
          action={<ViewAllLink href="/professor/courses" />}
        >
          {visibleCourses.length > 0 ? (
            <div className="flex flex-col gap-2">
              {visibleCourses.map((course) => (
                <CourseRow
                  key={course.id}
                  course={course}
                  // Index in the full list, so filtering doesn't change a course's look
                  index={courses.indexOf(course)}
                  href="/professor/courses"
                  trailing={
                    <div className="shrink-0 text-right text-xs text-muted tabular-nums">
                      <p>
                        <span className="font-semibold text-fg">{course.studentCount}</span>{" "}
                        {course.studentCount === 1 ? "student" : "students"}
                      </p>
                      <p>
                        <span className="font-semibold text-fg">{course.momentCount}</span>{" "}
                        {course.momentCount === 1 ? "moment" : "moments"}
                      </p>
                    </div>
                  }
                />
              ))}
            </div>
          ) : q ? (
            <EmptyState
              icon={SearchX}
              color="purple"
              title="No courses match your search"
              description={`Nothing for “${query.trim()}”.`}
            />
          ) : (
            <EmptyState
              icon={BookOpen}
              color="green"
              title="No courses yet"
              description="Your courses will show up here."
            />
          )}
        </SectionCard>
      </div>

      {toast && (
        <Toast
          key={toast.id}
          message={toast.message}
          action={toast.undo && { label: "Undo", onClick: toast.undo }}
          onDismiss={() => setToast(null)}
        />
      )}
    </>
  );
}
