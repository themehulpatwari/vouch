"use client";

import { Check, CircleCheckBig, Clock, CloudOff, FileText, SearchX, Users } from "lucide-react";
import { useState } from "react";

import { useCurrentUser } from "@/components/auth/AuthGate";
import { ConfirmationRow } from "@/components/domain/ConfirmationRow";
import { usePendingReview } from "@/components/domain/usePendingReview";
import { TopBar } from "@/components/layout/TopBar";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { SearchInput } from "@/components/ui/SearchInput";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatCard } from "@/components/ui/StatCard";
import { Toast } from "@/components/ui/Toast";
import { ViewAllLink } from "@/components/ui/ViewAllLink";
import { useMoments } from "@/lib/data/moments";

const VISIBLE_PENDING = 4;

/** Staggered entrance: each card rises in a little after the one before it */
function rise(order: number) {
  return {
    className: "animate-rise motion-reduce:animate-none",
    style: { animationDelay: `${80 + order * 70}ms` },
  };
}

// No letter-request data until the backend has it, so that shows zero
const letterRequests = 0;

export function ProfessorDashboard() {
  const user = useCurrentUser();
  const lastName = user.name.split(" ").at(-1);
  // Vouch requests sent to this professor
  const { moments: mine, loaded, error } = useMoments(user.email, "professor");
  const confirmedCount = mine.filter((m) => m.status === "confirmed").length;
  const studentCount = new Set(mine.map((m) => m.studentEmail)).size;
  // Read live from the list (not the pending copy), so new comments show up on the rows
  const commentCounts = new Map(mine.map((m) => [m.id, m.commentCount]));
  const { pending, leavingIds, pendingCount, resolve, toast, dismissToast } = usePendingReview(mine, loaded);
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const matches = (...fields: string[]) => !q || fields.some((f) => f.toLowerCase().includes(q));
  const visiblePending = pending
    .filter((p) => matches(p.title, p.studentName, p.courseCode))
    .slice(0, VISIBLE_PENDING);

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

      <SectionCard
        {...rise(4)}
        title={
          <>
            Pending Confirmations
            {pendingCount > 0 && (
              <span
                key={pendingCount}
                className="animate-pop rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning tabular-nums ring-1 ring-highlight/60 ring-inset motion-reduce:animate-none"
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
                href={`/professor/moments/${item.id}`}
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

      {toast && (
        <Toast
          key={toast.id}
          message={toast.message}
          action={toast.undo && { label: "Undo", onClick: toast.undo }}
          onDismiss={dismissToast}
        />
      )}
    </>
  );
}
