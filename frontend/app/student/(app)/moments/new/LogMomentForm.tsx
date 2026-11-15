"use client";

import { ArrowLeft, Plus, Send, SendHorizontal, X } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState } from "react";

import { useCurrentUser } from "@/components/auth/AuthGate";
import { AttachmentPicker } from "@/components/domain/AttachmentPicker";
import { AttachFilesButton } from "@/components/domain/AttachFilesButton";
import { attachmentProblem, ATTACHMENT_MAX_PER_MOMENT, uploadAttachments } from "@/lib/moment-attachments";
import { TopBar } from "@/components/layout/TopBar";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormMessage } from "@/components/ui/FormMessage";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { createVouchRequest } from "@/lib/data/moments";
import { errorMessage } from "@/lib/format";
import { MOMENT_TYPES } from "@/lib/moment-types";
import { saveSupportingMaterials, supportingLink, validateFiles } from "@/lib/supporting-materials";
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
  const [sharedFiles, setSharedFiles] = useState<File[]>([]);
  const [uploadProblems, setUploadProblems] = useState<string[]>([]);
  const [links, setLinks] = useState<string[]>([""]);
  const [files, setFiles] = useState<File[]>([]);
  // Keep the saved moment if local file storage fails, so retry never posts another request.
  const [created, setCreated] = useState<MomentRecord | null>(null);
  const [progress, setProgress] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<MomentRecord | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const values = links.map((link) => link.trim()).filter(Boolean);
      const validLinks = values.map(supportingLink);
      if (validLinks.some((link) => link === null)) throw new Error("Use a full http:// or https:// link (up to 2,048 characters).");
      validateFiles(files);
      setProgress("Sending request…");
      const moment = created ?? await createVouchRequest(user, {
        title, type, courseCode, date, description, professorEmail,
      });
      if (!created) {
        const { failed } = await uploadAttachments(moment.id, sharedFiles);
        setUploadProblems(failed.map(({ file, reason }) => `${file.name}: ${reason}`));
      }
      setCreated(moment);
      setProgress("Saving attachments in this browser…");
      await saveSupportingMaterials(moment.id, validLinks as string[], files);
      setSent(moment);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(false);
      setProgress("");
    }
  }

  function reset() {
    setSharedFiles([]);
    setUploadProblems([]);
    setTitle("");
    setDescription("");
    setDate(today());
    setSent(null);
    setCreated(null);
    setLinks([""]);
    setFiles([]);
    setError(null);
  }

  if (sent) {
    return (
      <>
        <TopBar title="Request sent" subtitle="Your professor will see it in their pending confirmations." />
        <Card className="max-w-2xl animate-rise motion-reduce:animate-none">
          {uploadProblems.map((problem) => <FormMessage key={problem} tone="error">{problem} You can retry from the moment’s page.</FormMessage>)}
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
          <fieldset disabled={pending || created !== null} className="flex min-w-0 flex-col gap-5">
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

          </fieldset>

          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-fg">Shared photos and videos (optional)</p>
            <p className="text-xs text-muted">Uploaded to your moment so your professor can view them on their device.</p>
            <AttachFilesButton disabled={pending || created !== null || sharedFiles.length >= ATTACHMENT_MAX_PER_MOMENT} onPick={(picked) => {
              const next = [...sharedFiles];
              const problems: string[] = [];
              for (const file of picked) {
                const problem = attachmentProblem(file);
                if (problem) problems.push(problem);
                else if (next.length >= ATTACHMENT_MAX_PER_MOMENT) problems.push("A moment can have at most 5 shared attachments.");
                else next.push(file);
              }
              setSharedFiles(next);
              setUploadProblems(problems);
            }} />
            {sharedFiles.map((file, index) => <div key={index} className="flex items-center gap-2 text-sm">
              <span>{file.name}</span>
              <Button variant="ghost" size="sm" disabled={pending || created !== null} onClick={() => setSharedFiles((current) => current.filter((_, i) => i !== index))}>Remove shared {file.name}</Button>
            </div>)}
            {uploadProblems.map((problem) => <FormMessage key={problem} tone="error">{problem}</FormMessage>)}
          </div>

          <div className="flex flex-col gap-3">
            <p className="text-[13px] font-medium text-fg-secondary">Supporting links (optional)</p>
            <p className="text-xs text-muted">Share a project, document or other context. Make sure your professor has access.</p>
            {links.map((link, index) => (
              <div key={index} className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <Input label={`Link ${index + 1}`} type="url" disabled={pending} placeholder="https://…" maxLength={2048} value={link}
                    onChange={(event) => setLinks((current) => current.map((value, i) => i === index ? event.target.value : value))} />
                </div>
                <Button variant="ghost" size="icon" className="mb-1.5" aria-label={`Remove link ${index + 1}`} disabled={pending} onClick={() => setLinks((current) => current.filter((_, i) => i !== index))}><X aria-hidden /></Button>
              </div>
            ))}
            {links.length < 5 && <Button variant="outline" size="sm" className="self-start" disabled={pending} onClick={() => setLinks((current) => [...current, ""])}><Plus aria-hidden /> Add link</Button>}
          </div>

          {created && !pending && <p role="status" className="text-sm text-fg-secondary">Your moment is saved. Retry saving the supporting materials, or remove them and finish.</p>}

          <p className="text-xs text-muted">Files and links are saved only in this browser. They are available in the professor view here, but are not sent to the professor’s device.</p>

          <AttachmentPicker files={files} disabled={pending} onRemove={(index) => setFiles((current) => current.filter((_, i) => i !== index))} onSelect={(selected) => {
            try {
              validateFiles([...files, ...selected]);
              setFiles((current) => [...current, ...selected]);
              setError(null);
            } catch (e) {
              setError(errorMessage(e));
            }
          }} />

          {error && <FormMessage tone="error">{error}</FormMessage>}
          {pending && <p role="status" className="text-sm text-muted">{progress}</p>}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Link href="/student/moments" className={buttonStyles({ variant: "ghost" })}>
              <ArrowLeft strokeWidth={1.75} aria-hidden />
              Cancel
            </Link>
            <Button type="submit" disabled={pending}>
              <Send strokeWidth={2} aria-hidden />
              {pending ? "Sending…" : created ? "Finish request" : "Send Vouch Request"}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
