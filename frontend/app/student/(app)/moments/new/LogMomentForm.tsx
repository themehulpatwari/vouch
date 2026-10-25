"use client";

import { ArrowLeft, Plus, Send, SendHorizontal } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState } from "react";

import { useCurrentUser } from "@/components/auth/AuthGate";
import { TopBar } from "@/components/layout/TopBar";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormMessage } from "@/components/ui/FormMessage";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { createVouchRequest } from "@/lib/data/moments";
import { errorMessage } from "@/lib/format";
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

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      setSent(await createVouchRequest(user, { title, type, courseCode, date, description, professorEmail }));
    } catch (e) {
      setError(errorMessage(e));
    }
    setPending(false);
  }

  function reset() {
    setTitle("");
    setDescription("");
    setDate(today());
    setSent(null);
  }

  if (sent) {
    return (
      <>
        <TopBar title="Request sent" subtitle="Your professor will see it in their pending confirmations." />
        <Card className="max-w-2xl animate-rise motion-reduce:animate-none">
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

          {error && <FormMessage tone="error">{error}</FormMessage>}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Link href="/student/moments" className={buttonStyles({ variant: "ghost" })}>
              <ArrowLeft strokeWidth={1.75} aria-hidden />
              Cancel
            </Link>
            <Button type="submit" disabled={pending}>
              <Send strokeWidth={2} aria-hidden />
              {pending ? "Sending…" : "Send Vouch Request"}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
