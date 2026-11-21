"use client";

import { ArrowLeft, ExternalLink, Pencil } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { useCurrentUser } from "@/components/auth/AuthGate";
import { TopBar } from "@/components/layout/TopBar";
import { Avatar } from "@/components/ui/Avatar";
import { Button, buttonStyles } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { Input, Textarea } from "@/components/ui/Input";
import { SectionCard } from "@/components/ui/SectionCard";
import { safeProfileUrl, saveStudentProfile, useStudentProfile, type StudentProfile } from "@/lib/student-profiles";

const LINK_FIELDS = [
  { key: "linkedinUrl", label: "LinkedIn", placeholder: "https://www.linkedin.com/in/your-name" },
  { key: "githubUrl", label: "GitHub", placeholder: "https://github.com/your-name" },
  { key: "websiteUrl", label: "Personal website", placeholder: "https://your-website.com" },
] as const;

export function ProfileDetails({ name, email, avatarUrl, profile }: {
  name: string; email: string; avatarUrl?: string; profile: StudentProfile;
}) {
  const graduation = /^\d{4}-(0[1-9]|1[0-2])$/.test(profile.graduationDate)
    ? new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
      .format(new Date(`${profile.graduationDate}-01T00:00:00Z`)) : null;
  const links = LINK_FIELDS.flatMap((field) => {
    const href = safeProfileUrl(profile[field.key]);
    return href ? [{ ...field, href }] : [];
  });
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
      <SectionCard title="Student profile">
        <div className="flex items-center gap-3">
          <Avatar name={name} src={avatarUrl} />
          <div className="min-w-0"><p className="font-semibold break-words">{name}</p><p className="text-sm break-all text-muted">{email}</p></div>
        </div>
        <dl className="mt-6 text-sm"><dt className="text-muted">Expected graduation</dt><dd className="mt-1 font-medium">{graduation ?? "Not added yet"}</dd></dl>
      </SectionCard>
      <div className="space-y-5">
        <SectionCard title="About"><p className="text-sm whitespace-pre-wrap text-fg-secondary [overflow-wrap:anywhere]">{profile.bio || "No bio added yet."}</p></SectionCard>
        <SectionCard title="Links">
          {links.length ? <div className="flex flex-col gap-3">{links.map(({ key, label, href }) => (
            <a key={key} href={href} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-2 rounded-control p-2 text-sm text-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent">
              <span>{label}<span className="mt-1 block break-all text-xs text-muted">{href}</span></span><ExternalLink size={16} className="shrink-0" aria-hidden /><span className="sr-only"> (opens in a new tab)</span>
            </a>
          ))}</div> : <p className="text-sm text-muted">No links added yet.</p>}
        </SectionCard>
      </div>
    </div>
  );
}

export function StudentProfileScreen() {
  const user = useCurrentUser();
  const profile = useStudentProfile(user.email);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <>
      <TopBar title="My Profile" subtitle="Introduce yourself to the professors reviewing your moments." actions={
        <Link href="/student/dashboard" className={buttonStyles({ variant: "outline" })}><ArrowLeft aria-hidden />Dashboard</Link>
      } />
      <div className="max-w-5xl space-y-5">
        <p className="text-sm text-muted">Profile changes are saved in this browser only. They won’t sync to another device or browser.</p>
        {saved && <FormMessage tone="info">Profile saved in this browser.</FormMessage>}
        {editing ? <ProfileEditor initial={profile} email={user.email} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); setSaved(true); }} /> : <>
          <Button onClick={() => { setEditing(true); setSaved(false); }}><Pencil aria-hidden />Edit profile</Button>
          <ProfileDetails name={user.name} email={user.email} avatarUrl={user.avatarUrl} profile={profile} />
        </>}
      </div>
    </>
  );
}

function ProfileEditor({ initial, email, onCancel, onSaved }: {
  initial: StudentProfile; email: string; onCancel: () => void; onSaved: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = { ...draft, bio: draft.bio.trim() };
    for (const { key, label } of LINK_FIELDS) {
      next[key] = draft[key].trim();
      if (next[key] && !safeProfileUrl(next[key])) { setError(`Use a full http:// or https:// URL for ${label}.`); return; }
    }
    try { saveStudentProfile(email, next); onSaved(); }
    catch { setError("Your browser couldn't save this profile. Check that browser storage is available, then try again."); }
  }
  return (
    <SectionCard title="Edit profile">
      <form onSubmit={submit} className="space-y-5">
        <Textarea label="Bio" maxLength={1000} value={draft.bio} onChange={(e) => setDraft({ ...draft, bio: e.target.value })} hint={`${draft.bio.length}/1000 characters`} placeholder="Tell your professors about your interests, goals, and experience." />
        <Input label="Expected graduation" type="month" min="1900-01" max="2200-12" value={draft.graduationDate} onChange={(e) => setDraft({ ...draft, graduationDate: e.target.value })} />
        <div className="grid gap-5 sm:grid-cols-2">{LINK_FIELDS.map(({ key, label, placeholder }) => (
          <Input key={key} label={label} type="url" maxLength={2048} value={draft[key]} placeholder={placeholder} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
        ))}</div>
        <p className="text-xs text-muted">All fields are optional. Clear a field to remove it from your profile.</p>
        {error && <FormMessage tone="error">{error}</FormMessage>}
        <div className="flex flex-wrap gap-3"><Button type="submit">Save profile</Button><Button variant="outline" onClick={onCancel}>Cancel</Button></div>
      </form>
    </SectionCard>
  );
}
