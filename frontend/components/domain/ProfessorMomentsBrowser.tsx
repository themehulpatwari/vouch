"use client";

import { CircleCheckBig, CloudOff, SearchX, SlidersHorizontal, Users, X } from "lucide-react";
import { useId, useRef, useState } from "react";

import { ConfirmationRow } from "@/components/domain/ConfirmationRow";
import { MomentRow } from "@/components/domain/MomentRow";
import { TopBar } from "@/components/layout/TopBar";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormMessage } from "@/components/ui/FormMessage";
import { Select } from "@/components/ui/Input";
import { SearchInput } from "@/components/ui/SearchInput";
import { SectionCard } from "@/components/ui/SectionCard";
import { Toast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import type { MomentRecord, PendingConfirmation } from "@/lib/types";
import {
  courseKey, filterProfessorMoments, groupProfessorStudents, studentKey,
  type ProfessorMomentFilters, type ProfessorMomentStatus,
} from "@/lib/professor-moment-filters";

const STATUS_LABELS: Record<ProfessorMomentStatus, string> = {
  pending: "Waiting for you",
  reviewed: "Reviewed moments",
  confirmed: "Confirmed moments",
  declined: "Declined moments",
};

export type ProfessorMomentsBrowserProps = {
  title: string;
  subtitle: string;
  defaultStatus: "pending" | "reviewed";
  moments: MomentRecord[];
  loaded: boolean;
  error: string | null;
  leavingIds?: string[];
  onConfirm: (moment: PendingConfirmation) => void;
  onDecline: (moment: PendingConfirmation) => void;
  toast?: { id: number; message: string; undo?: () => void } | null;
  onDismissToast: () => void;
};

/**
 * SCRUM-33 frontend: shared UI for the pending and reviewed moment pages.
 * Owns the student panel, search, expandable filters and result states.
 * Its caller supplies authorized moments and review callbacks; this component
 * filters the supplied records locally and does not fetch or authorize data.
 */
export function ProfessorMomentsBrowser({
  title, subtitle, defaultStatus, moments, loaded, error, leavingIds = [],
  onConfirm, onDecline, toast = null, onDismissToast,
}: ProfessorMomentsBrowserProps) {
  const [filters, setFilters] = useState<ProfessorMomentFilters>({ query: "", course: "", status: defaultStatus });
  const [selectedEmail, setSelectedEmail] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const filtersId = useId();
  const resultsId = useId();

  // Each existing page keeps its own status scope, even when other filters change.
  const scopedMoments = filterProfessorMoments(moments, { query: "", course: "", status: defaultStatus });
  const matching = filterProfessorMoments(scopedMoments, filters);
  const students = groupProfessorStudents(matching);
  // Keep a pending row only for its existing exit animation. Counts use live data.
  const displayMatches = filters.status === "pending" && leavingIds.length > 0
    ? filterProfessorMoments(moments.map((moment) => leavingIds.includes(moment.id)
      ? { ...moment, status: "pending" } : moment), filters)
    : matching;
  const selectedStudent = groupProfessorStudents(displayMatches).find((student) => student.email === selectedEmail);
  // An edited moment or completed review may remove the selected student's last match.
  // Clear the stored selection as well, so it cannot silently reappear on a later refresh.
  if (selectedEmail && loaded && !selectedStudent) setSelectedEmail(null);
  const activeEmail = selectedStudent?.email ?? null;
  const rows = displayMatches.filter((moment) => !activeEmail || studentKey(moment.studentEmail) === activeEmail);
  const resultCount = matching.filter((moment) => !activeEmail || studentKey(moment.studentEmail) === activeEmail).length;
  const courses = [...new Set(scopedMoments.map((moment) => courseKey(moment.courseCode)))].sort();
  const activeFilterCount = Number(Boolean(activeEmail)) + Number(Boolean(filters.course))
    + Number(filters.status !== defaultStatus);
  const hasFilters = Boolean(filters.query || filters.course || filters.status !== defaultStatus || activeEmail);

  function clearFilters() {
    setFilters({ query: "", course: "", status: defaultStatus });
    setSelectedEmail(null);
  }

  const studentButton = (active: boolean) => cn(
    "flex w-full cursor-pointer items-center gap-3 rounded-row border p-3 text-left transition-colors",
    "focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:outline-none",
    active ? "border-accent/30 bg-accent-soft text-fg" : "border-transparent hover:bg-glass-strong",
  );

  return (
    <>
      <TopBar title={title} subtitle={subtitle} />

      {error && <div className="mb-5"><FormMessage tone="error">{error}</FormMessage></div>}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <aside aria-label="Filter by student" className="min-w-0 xl:col-start-2 xl:row-start-1">
          <SectionCard title={<>Students <span className="text-xs font-normal text-muted">{students.length}</span></>}>
            <p className="mb-3 text-xs text-muted">{defaultStatus === "pending" ? "Students matching your search and course." : "Students matching your search, course, and status."}</p>
            {!loaded ? <p className="text-sm text-muted" aria-busy="true">Loading students…</p> : error && moments.length === 0 ? (
              <p className="text-sm text-muted">Students will appear when moments can be loaded.</p>
            ) : students.length === 0 ? (
              <p className="text-sm text-muted">{hasFilters || scopedMoments.length > 0 ? "No students match this view." : (defaultStatus === "pending" ? "Students who send you moments will appear here." : "Students with reviewed moments will appear here.")}</p>
            ) : (
              <div className="flex flex-col gap-1">
                <button type="button" aria-pressed={!activeEmail} aria-controls={resultsId} onClick={() => setSelectedEmail(null)} className={studentButton(!activeEmail)}>
                  <Users size={20} aria-hidden className="shrink-0 text-accent" />
                  <span className="flex-1 text-sm font-semibold">All students</span>
                  <span className="text-xs text-muted tabular-nums">{matching.length} {matching.length === 1 ? "moment" : "moments"}</span>
                </button>
                {students.map((student) => (
                  <button
                    key={student.email}
                    type="button"
                    aria-label={`Show moments from ${student.name} (${student.email})`}
                    aria-pressed={activeEmail === student.email}
                    aria-controls={resultsId}
                    onClick={() => setSelectedEmail(student.email)}
                    className={studentButton(activeEmail === student.email)}
                  >
                    <Avatar name={student.name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{student.name}</span>
                      <span className="block truncate text-xs text-muted" title={student.email}>{student.email}</span>
                      <span className="mt-1 block text-xs text-muted">
                        {student.total} {student.total === 1 ? "moment" : "moments"}
                        {student.counts.pending > 0 && ` · ${student.counts.pending} pending`}
                        {student.counts.confirmed > 0 && ` · ${student.counts.confirmed} confirmed`}
                        {student.counts.declined > 0 && ` · ${student.counts.declined} declined`}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </SectionCard>
        </aside>

        <div id={resultsId} className="min-w-0 xl:col-start-1 xl:row-start-1">
          <SectionCard
            title={<>{STATUS_LABELS[filters.status]} <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs text-accent tabular-nums">{resultCount}</span></>}
            className="[&>header]:flex-wrap"
            action={
              <div className="flex w-full min-w-0 items-center gap-2 sm:ml-auto sm:w-auto">
                <SearchInput
                  aria-label="Search students or moments"
                  placeholder="Search students, moments…"
                  value={filters.query}
                  onChange={(event) => setFilters({ ...filters, query: event.target.value })}
                  className="min-w-0 flex-1 sm:w-72 sm:flex-none 2xl:w-80"
                  shortcut
                />
                <Button
                  ref={filterButtonRef}
                  variant="outline"
                  size="icon"
                  className={cn("relative size-10 rounded-full", (filtersOpen || activeFilterCount > 0) && "bg-accent-soft text-accent")}
                  aria-label={filtersOpen ? "Hide filters" : "Show filters"}
                  aria-expanded={filtersOpen}
                  aria-controls={filtersId}
                  title="Filters"
                  onClick={() => setFiltersOpen((open) => !open)}
                >
                  <SlidersHorizontal aria-hidden />
                  {activeFilterCount > 0 && <span aria-hidden className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-accent-fill text-[10px] text-accent-fg">{activeFilterCount}</span>}
                </Button>
              </div>
            }
          >
            {filtersOpen && (
              <section
                id={filtersId}
                aria-label="Moment filters"
                className="mb-4 border-b border-glass-border pb-4"
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setFiltersOpen(false);
                    filterButtonRef.current?.focus();
                  }
                }}
              >
                <div className={cn("grid gap-4", defaultStatus === "pending" ? "sm:grid-cols-2" : "sm:grid-cols-3")}>
                  <Select label="Student name" value={activeEmail ?? ""} onChange={(event) => setSelectedEmail(event.target.value || null)}>
                    <option value="">All students</option>
                    {groupProfessorStudents(displayMatches).map((student) => (
                      <option key={student.email} value={student.email}>{student.name} ({student.email})</option>
                    ))}
                  </Select>
                  <Select label="Course" value={filters.course} onChange={(event) => setFilters({ ...filters, course: event.target.value })}>
                    <option value="">All courses</option>
                    {courses.map((course) => <option key={course} value={course}>{course}</option>)}
                  </Select>
                  {defaultStatus === "reviewed" && (
                    <Select
                      label="Status"
                      value={filters.status}
                      onChange={(event) => setFilters({ ...filters, status: event.target.value as ProfessorMomentStatus })}
                    >
                      <option value="reviewed">Confirmed &amp; declined</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="declined">Declined</option>
                    </Select>
                  )}
                </div>
              </section>
            )}

            <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-2">
              <p role="status" aria-live="polite" className="text-xs text-muted">
                {!loaded ? "Loading moments…" : error && moments.length === 0 ? "Moments unavailable" : (
                  <>Showing {resultCount} of {scopedMoments.length} moments{selectedStudent ? ` · ${selectedStudent.name} (${selectedStudent.email})` : ""}</>
                )}
              </p>
              {hasFilters && <Button variant="ghost" size="sm" onClick={clearFilters}><X aria-hidden />Clear filters</Button>}
            </div>
            {!loaded ? (
              <p className="text-sm text-muted" aria-busy="true">Loading moments…</p>
            ) : error && moments.length === 0 ? (
              <EmptyState icon={CloudOff} color="amber" title="Couldn't load your moments" description="Please refresh to try again." />
            ) : rows.length > 0 ? (
              <div className="flex flex-col gap-2">
                {rows.map((moment) => moment.status === "pending" ? (
                  <ConfirmationRow
                    key={moment.id}
                    item={moment}
                    leaving={leavingIds.includes(moment.id)}
                    href={`/professor/moments/${moment.id}`}
                    commentCount={moment.commentCount}
                    onConfirm={onConfirm}
                    onDecline={onDecline}
                  />
                ) : (
                  <MomentRow key={moment.id} moment={moment} href={`/professor/moments/${moment.id}`} person={moment.studentName} commentCount={moment.commentCount} />
                ))}
              </div>
            ) : hasFilters ? (
              <EmptyState icon={SearchX} color="purple" title="No moments match your filters" description={defaultStatus === "pending" ? "Try another student or course, or clear your filters." : "Try another student, course, or status, or clear your filters."} action={<Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button>} />
            ) : (
              <EmptyState icon={CircleCheckBig} color="green" title={defaultStatus === "pending" ? "You're all caught up" : "No reviewed moments yet"} description={defaultStatus === "pending" ? "No student moments are waiting for your review." : "Moments you confirm or decline will appear here."} />
            )}
          </SectionCard>
        </div>
      </div>

      {toast && <Toast key={toast.id} message={toast.message} action={toast.undo && { label: "Undo", onClick: toast.undo }} onDismiss={onDismissToast} />}
    </>
  );
}
