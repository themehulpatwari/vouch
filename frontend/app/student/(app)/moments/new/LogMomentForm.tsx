"use client";

import { ArrowLeft, Film, ImageIcon, Plus, Send, SendHorizontal, X } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState } from "react";

import { useCurrentUser } from "@/components/auth/AuthGate";
import { AttachFilesButton } from "@/components/domain/AttachFilesButton";
import { TopBar } from "@/components/layout/TopBar";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormMessage } from "@/components/ui/FormMessage";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { createVouchRequest } from "@/lib/data/moments";
import { errorMessage } from "@/lib/format";
import {
  ATTACHMENT_HINT,
  ATTACHMENT_MAX_PER_MOMENT,
  attachmentProblem,
  formatBytes,
  uploadAttachments,
} from "@/lib/moment-attachments";
import { MOMENT_TYPES } from "@/lib/moment-types";
import { UNIVERSITY_EMAIL_DOMAIN } from "@/lib/supabase";
import type { MomentRecord, MomentType } from "@/lib/types";

/** Today in the user's time zone, as "2026-10-25" */
const today = () => new Date().toLocaleDateString("en-CA");

/** The "vouch request": a student logs a moment and asks a professor to confirm it */
export function LogMomentForm() {
  const user = useCurrentUser();
  const [title, setTitle] = useState("");
  const [type, setType] = useState<MomentType>("presentation");
  const [courseCode, setCourseCode] = useState("");
  const [date, setDate] = useState(today);
  const [professorEmail, setProfessorEmail] = useState("");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<MomentRecord | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [fileProblems, setFileProblems] = useState<string[]>([]);
  // Files that didn't upload after the moment was sent; they can be added from its page
  const [failedUploads, setFailedUploads] = useState<string[]>([]);

  function pickFiles(picked: File[]) {
    const problems: string[] = [];
    const next = [...files];
    for (const file of picked) {
      const problem = attachmentProblem(file);
      if (problem) problems.push(problem);
      else if (next.length >= ATTACHMENT_MAX_PER_MOMENT) {
        problems.push(`A moment can have at most ${ATTACHMENT_MAX_PER_MOMENT} attachments, so ${file.name} was left out.`);
      } else next.push(file);
    }
    setFiles(next);
    setFileProblems(problems);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    let moment: MomentRecord;
    try {
      moment = await createVouchRequest(user, { title, type, courseCode, date, description, professorEmail });
    } catch (e) {
      setError(errorMessage(e));
      setPending(false);
      return;
    }
    // The moment is saved; a file that fails here doesn't undo it
    const { failed } = await uploadAttachments(moment.id, files);
    setFailedUploads(failed.map(({ file, reason }) => `${file.name}: ${reason}`));
    setSent(moment);
    setPending(false);
  }

  function reset() {
    setTitle("");
    setDescription("");
    setDate(today());
    setFiles([]);
    setFileProblems([]);
    setFailedUploads([]);
    setSent(null);
  }

  if (sent) {
    return (
      <>
        <TopBar title="Request sent" subtitle="Your professor will see it in their pending confirmations." />
        <Card className="max-w-2xl animate-rise motion-reduce:animate-none">
          {failedUploads.length > 0 && (
            <div className="flex flex-col gap-2 px-6 pt-6">
              <FormMessage tone="error">
                {failedUploads.length === 1 ? "A file" : `${failedUploads.length} files`} couldn&apos;t be attached. You
                can add {failedUploads.length === 1 ? "it" : "them"} from{" "}
                <Link href={`/student/moments/${sent.id}`} className="font-medium underline">
                  the moment&apos;s page
                </Link>
                .
              </FormMessage>
              <ul className="list-disc pl-5 text-xs text-muted">
                {failedUploads.map((failure) => (
                  <li key={failure}>{failure}</li>
                ))}
              </ul>
            </div>
          )}
          <EmptyState
            icon={SendHorizontal}
            color="green"
            title={`Sent to Prof. ${sent.professorName}`}
            description={`“${sent.title}” is pending until they confirm it. You'll see the status change on your Moments page.`}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/student/moments" className={buttonStyles({ size: "sm" })}>
                  View my moments
                </Link>
                <Button variant="outline" size="sm" onClick={reset}>
                  <Plus strokeWidth={2} aria-hidden />
                  Log another
                </Button>
              </div>
            }
          />
        </Card>
      </>
    );
  }

  return (
    <>
      <TopBar title="Log a Moment" subtitle="Tell a professor what you did, and ask them to vouch for it." />

      <Card className="max-w-2xl animate-rise p-6 motion-reduce:animate-none sm:p-8">
        <form onSubmit={onSubmit} className="flex flex-col gap-5">
          <Input
            label="What did you do?"
            placeholder="e.g. Final Project Presentation"
            required
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Select label="Type" value={type} onChange={(e) => setType(e.target.value as MomentType)}>
              {Object.entries(MOMENT_TYPES).map(([value, { label }]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            <Input
              label="Course"
              placeholder="e.g. CS 320"
              required
              maxLength={20}
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
            />
            <Input
              label="Date"
              type="date"
              required
              max={today()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <Input
              label="Professor's email"
              type="email"
              placeholder={`professor@${UNIVERSITY_EMAIL_DOMAIN}`}
              hint="The professor who'll vouch for this."
              required
              value={professorEmail}
              onChange={(e) => setProfessorEmail(e.target.value)}
            />
          </div>

          <Textarea
            label="Details (optional)"
            placeholder="What was your part? Anything that helps them remember it."
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-fg">Attachments (optional)</p>
                <p className="mt-0.5 text-xs text-muted">A photo or short video helps them remember. {ATTACHMENT_HINT}</p>
              </div>
              <AttachFilesButton onPick={pickFiles} disabled={pending || files.length >= ATTACHMENT_MAX_PER_MOMENT} />
            </div>

            {files.length > 0 && (
              <ul className="mt-3 flex flex-col gap-2">
                {files.map((file, index) => {
                  const Icon = file.type === "video/mp4" ? Film : ImageIcon;
                  return (
                    <li
                      key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                      className="flex items-center gap-3 rounded-row border border-glass-border bg-glass-subtle py-2 pr-2 pl-3"
                    >
                      <Icon size={16} strokeWidth={1.75} aria-hidden className="shrink-0 text-muted" />
                      <span className="min-w-0 flex-1 truncate text-sm text-fg" title={file.name}>
                        {file.name}
                      </span>
                      <span className="shrink-0 text-xs text-muted tabular-nums">{formatBytes(file.size)}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        disabled={pending}
                        onClick={() => setFiles(files.filter((_, i) => i !== index))}
                        aria-label={`Remove ${file.name}`}
                      >
                        <X strokeWidth={2} aria-hidden />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}

            {fileProblems.length > 0 && (
              <div className="mt-3 flex flex-col gap-2">
                {fileProblems.map((problem) => (
                  <FormMessage key={problem} tone="error">
                    {problem}
                  </FormMessage>
                ))}
              </div>
            )}
          </div>

          {error && <FormMessage tone="error">{error}</FormMessage>}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Link href="/student/moments" className={buttonStyles({ variant: "ghost" })}>
              <ArrowLeft strokeWidth={1.75} aria-hidden />
              Cancel
            </Link>
            <Button type="submit" disabled={pending}>
              <Send strokeWidth={2} aria-hidden />
              {pending ? (files.length > 0 ? "Sending and uploading…" : "Sending…") : "Send Vouch Request"}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
