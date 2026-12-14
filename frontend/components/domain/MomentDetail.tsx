"use client";

import { ArrowLeft, ExternalLink, FileText } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState } from "react";

import { useCurrentUser } from "@/components/auth/AuthGate";
import { CommentThread } from "@/components/domain/CommentThread";
import { MomentAttachments } from "@/components/domain/MomentAttachments";
import { MomentEditor } from "@/components/domain/MomentEditor";
import { MomentReview } from "@/components/domain/MomentReview";
import { TopBar } from "@/components/layout/TopBar";
import { buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormMessage } from "@/components/ui/FormMessage";
import { IconTile } from "@/components/ui/IconTile";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useMoments } from "@/lib/data/moments";
import { formatDate } from "@/lib/format";
import { supportingLink } from "@/lib/moment-links";
import { MOMENT_TYPES } from "@/lib/moment-types";
import { studentProfileHref } from "@/lib/student-profiles";
import type { MomentRecord } from "@/lib/types";

type Side = "student" | "professor";

const BACK: Record<Side, { href: string; label: string }> = {
  student: { href: "/student/moments", label: "Moments" },
  professor: { href: "/professor/dashboard", label: "Dashboard" },
};

/**
 * One moment and its comment thread, for its student or the professor asked to vouch. The
 * professor can also confirm or decline it here, and the student can edit it.
 */
export function MomentDetail({ id, as }: { id: string; as: Side }) {
  const user = useCurrentUser();
  const { moments, loaded, error } = useMoments(user.email, as);
  const moment = moments.find((m) => m.id === id);
  const back = BACK[as];

  const backLink = (
    <Link href={back.href} className={buttonStyles({ variant: "outline" })}>
      <ArrowLeft strokeWidth={1.75} aria-hidden />
      {back.label}
    </Link>
  );

  if (!moment) {
    if (!loaded) return <TopBar title="Loading moment…" actions={backLink} />;
    return (
      <>
        <TopBar title="Moment" actions={backLink} />
        <div className="max-w-xl">
          {error ? (
            <FormMessage tone="error">{error}</FormMessage>
          ) : (
            <EmptyState
              icon={FileText}
              color="blue"
              title="Moment not found"
              description="It may have been removed, or it isn't one of yours."
              className="glass rounded-card shadow-glass"
            />
          )}
        </div>
      </>
    );
  }

  return <MomentDetailView moment={moment} as={as} currentEmail={user.email} backLink={backLink} />;
}

type MomentDetailViewProps = {
  moment: MomentRecord;
  as: Side;
  currentEmail: string;
  backLink?: ReactNode;
};

/** The loaded moment's details and comments */
export function MomentDetailView({ moment: cached, as, currentEmail, backLink }: MomentDetailViewProps) {
  // A student's saved edit shows right away, until the shared list reloads with it
  const [edited, setEdited] = useState<{ from: MomentRecord; saved: MomentRecord } | null>(null);
  const moment = edited?.from === cached ? edited.saved : cached;
  const { icon, color, label } = MOMENT_TYPES[moment.type];
  // The backend only saves http(s) links; this keeps anything else from becoming a link
  const links = (moment.links ?? []).map(supportingLink).filter((link): link is string => link !== null);
  const otherParty =
    as === "student"
      ? { heading: "Vouching professor", name: moment.professorName ? `Prof. ${moment.professorName}` : "No longer on Vouch", email: moment.professorEmail }
      : { heading: "Student", name: moment.studentName, email: moment.studentEmail };

  return (
    <>
      <TopBar title={moment.title} subtitle={`${moment.courseCode} • ${formatDate(moment.date)}`} actions={backLink} />

      <div className="grid max-w-5xl grid-cols-1 gap-5 xl:grid-cols-[1fr_1.3fr]">
        {/* Not animated itself: the glass cards inside it rise on their own */}
        <div className="flex h-fit flex-col gap-5">
          <SectionCard title="Details" className="animate-rise motion-reduce:animate-none">
            <div className="flex items-center gap-3">
              <IconTile icon={icon} color={color} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-fg">{label}</p>
                <p className="text-xs text-muted">{formatDate(moment.date)}</p>
              </div>
              <StatusBadge status={moment.status} />
            </div>

            <dl className="mt-5 flex flex-col gap-4 text-sm">
              <div>
                <dt className="text-xs font-medium text-muted">Course</dt>
                <dd className="mt-0.5 text-fg">{moment.courseCode}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">{otherParty.heading}</dt>
                <dd className="mt-0.5 text-fg">{otherParty.name}</dd>
                {otherParty.email && <dd className="text-xs text-muted">{otherParty.email}</dd>}
                {as === "professor" && moment.studentEmail && (
                  <dd className="mt-2"><Link href={studentProfileHref(moment.studentEmail)} className={buttonStyles({ variant: "outline", size: "sm" })}>View student profile</Link></dd>
                )}
              </div>
              {moment.description && (
                <div>
                  <dt className="text-xs font-medium text-muted">Description</dt>
                  <dd className="mt-0.5 whitespace-pre-wrap text-fg-secondary [overflow-wrap:anywhere]">
                    {moment.description}
                  </dd>
                </div>
              )}
              {links.length > 0 && (
                <div>
                  <dt className="text-xs font-medium text-muted">Supporting links</dt>
                  {links.map((url, index) => (
                    <dd key={`${url}-${index}`} className="mt-1">
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-full items-start gap-1.5 text-accent underline underline-offset-2"
                      >
                        <ExternalLink size={14} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden />
                        <span className="break-all">{url}</span>
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    </dd>
                  ))}
                </div>
              )}
            </dl>

            {as === "professor" && <MomentReview moment={moment} />}
            {as === "student" && <MomentEditor key={moment.id} moment={moment} onSaved={(saved) => setEdited({ from: cached, saved })} />}
          </SectionCard>

          <MomentAttachments
            momentId={moment.id}
            status={moment.status}
            editable={as === "student"}
            reviewer={moment.professorName ? `Prof. ${moment.professorName}` : undefined}
            className="animate-rise [animation-delay:140ms] motion-reduce:animate-none"
          />
        </div>

        <CommentThread
          momentId={moment.id}
          currentEmail={currentEmail}
          className="animate-rise [animation-delay:70ms] motion-reduce:animate-none"
        />
      </div>
    </>
  );
}
