"use client";

import { ArrowLeft, Check, Copy, ExternalLink, FileCheck2, Pencil } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { useCurrentUser } from "@/components/auth/AuthGate";
import { MomentRow } from "@/components/domain/MomentRow";
import { TopBar } from "@/components/layout/TopBar";
import { Avatar } from "@/components/ui/Avatar";
import { Button, buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormMessage } from "@/components/ui/FormMessage";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { SectionCard } from "@/components/ui/SectionCard";
import { errorMessage } from "@/lib/format";
import {
  changesFrom, formatGraduation, formFrom, PROFILE_LIMITS, profileShareUrl, type ProfileFields,
  type ProfileForm, safeProfileUrl, saveMyProfile, useMyProfile,
} from "@/lib/student-profiles";
import type { Profile, PublicProfile } from "@/lib/types";

const LINK_FIELDS = [
  { key: "linkedinUrl", label: "LinkedIn", placeholder: "linkedin.com/in/your-name" },
  { key: "githubUrl", label: "GitHub", placeholder: "github.com/your-name" },
] as const;

/** A student's profile, read-only. Shared by the student's own page, professors, and the public page. */
export function ProfileDetails({ name, email, avatarUrl, profile }: {
  name: string; email?: string; avatarUrl?: string | null; profile: ProfileFields;
}) {
  const graduation = formatGraduation(profile.graduationDate);
  const links = LINK_FIELDS.flatMap((field) => {
    const href = safeProfileUrl(profile[field.key]);
    return href ? [{ ...field, href }] : [];
  });
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
      <SectionCard title="Student profile">
        <div className="flex items-center gap-3">
          <Avatar name={name} src={avatarUrl ?? undefined} />
          <div className="min-w-0">
            <p className="font-semibold break-words">{name}</p>
            {email && <p className="text-sm break-all text-muted">{email}</p>}
          </div>
        </div>
        <dl className="mt-6 space-y-4 text-sm">
          <div><dt className="text-muted">Major</dt><dd className="mt-1 font-medium break-words">{profile.major || "Not added yet"}</dd></div>
          <div><dt className="text-muted">Expected graduation</dt><dd className="mt-1 font-medium">{graduation ?? "Not added yet"}</dd></div>
        </dl>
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

/** A student's professor-confirmed moments, from every professor. Shown to professors and on the public page. */
export function ConfirmedMoments({ moments }: { moments: PublicProfile["moments"] }) {
  return (
    <SectionCard title={`Confirmed moments (${moments.length})`}>
      {moments.length ? (
        <div className="space-y-3">{moments.map((moment) => (
          <MomentRow key={moment.id} moment={{ ...moment, status: "confirmed" }} person={moment.professorName ? `Confirmed by ${moment.professorName}` : undefined} />
        ))}</div>
      ) : <EmptyState icon={FileCheck2} color="green" title="No confirmed moments yet" description="Moments show here once a professor confirms them." />}
    </SectionCard>
  );
}

export function StudentProfileScreen() {
  const user = useCurrentUser();
  const { data: profile, loaded, error, replace } = useMyProfile();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <>
      <TopBar title="My Profile" subtitle="Introduce yourself to the professors reviewing your moments." actions={
        <Link href="/student/dashboard" className={buttonStyles({ variant: "outline" })}><ArrowLeft aria-hidden />Dashboard</Link>
      } />
      <div className="max-w-5xl space-y-5">
        {error ? <FormMessage tone="error">{error}</FormMessage> : !loaded || !profile ? <p role="status" className="text-sm text-muted">Loading profile…</p> : <>
          {saved && <FormMessage tone="info">Profile saved.</FormMessage>}
          {editing ? (
            <ProfileEditor profile={profile} onCancel={() => setEditing(false)} onSaved={(next) => { replace(next); setEditing(false); setSaved(true); }} />
          ) : <>
            <Button onClick={() => { setEditing(true); setSaved(false); }}><Pencil aria-hidden />Edit profile</Button>
            <ProfileDetails name={profile.fullName || user.name} email={profile.email} avatarUrl={profile.avatarUrl ?? user.avatarUrl} profile={profile} />
            <ShareLink shareToken={profile.shareToken} />
          </>}
        </>}
      </div>
    </>
  );
}

function ShareLink({ shareToken }: { shareToken: string }) {
  const url = profileShareUrl(shareToken);
  const [copied, setCopied] = useState<boolean | null>(null);
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true); }
    catch { setCopied(false); }
  }
  return (
    <SectionCard title="Share your profile">
      <p className="text-sm text-muted">Anyone with this link can see your profile and the moments professors have confirmed. Your email, pending moments, comments and attachments stay private.</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <code className="min-w-0 flex-1 rounded-control border border-glass-border bg-glass-subtle px-3 py-2 text-xs break-all text-fg-secondary">{url}</code>
        <Button variant="outline" size="sm" onClick={copy}>{copied ? <Check aria-hidden /> : <Copy aria-hidden />}{copied ? "Copied" : "Copy link"}</Button>
        <a href={url} target="_blank" rel="noopener noreferrer" className={buttonStyles({ variant: "outline", size: "sm" })}><ExternalLink aria-hidden />Open<span className="sr-only"> (opens in a new tab)</span></a>
      </div>
      {copied === false && <p className="mt-2 text-xs text-muted">Couldn’t copy automatically. Select the link above and copy it.</p>}
    </SectionCard>
  );
}

function ProfileEditor({ profile, onCancel, onSaved }: {
  profile: Profile; onCancel: () => void; onSaved: (profile: Profile) => void;
}) {
  const [draft, setDraft] = useState<ProfileForm>(() => formFrom(profile));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (key: keyof ProfileForm) => (e: { target: { value: string } }) => setDraft({ ...draft, [key]: e.target.value });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const [year, month] = draft.graduationDate.split("-");
    if (!year !== !month) return setError("Choose both a month and a year for graduation, or clear both.");
    const changes = changesFrom(profile, draft);
    if (!Object.keys(changes).length) return onSaved(profile);
    setSaving(true);
    setError("");
    try { onSaved(await saveMyProfile(changes)); }
    catch (e) { setError(errorMessage(e)); setSaving(false); }
  }
  return (
    <SectionCard title="Edit profile">
      <form onSubmit={submit} className="space-y-5">
        <Textarea label="Bio" maxLength={PROFILE_LIMITS.bio} value={draft.bio} onChange={set("bio")} hint={`${draft.bio.length}/${PROFILE_LIMITS.bio} characters`} placeholder="Tell your professors about your interests, goals, and experience." />
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="Major" maxLength={PROFILE_LIMITS.major} value={draft.major} onChange={set("major")} placeholder="Computer Science" />
          <GraduationField value={draft.graduationDate} onChange={(graduationDate) => setDraft({ ...draft, graduationDate })} />
          {LINK_FIELDS.map(({ key, label, placeholder }) => (
            <Input key={key} label={label} inputMode="url" autoComplete="url" maxLength={PROFILE_LIMITS.link} value={draft[key]} placeholder={placeholder} onChange={set(key)} />
          ))}
        </div>
        <p className="text-xs text-muted">All fields are optional. Clear a field to remove it from your profile. Your name and photo come from your Google account.</p>
        {error && <FormMessage tone="error">{error}</FormMessage>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save profile"}</Button>
          <Button variant="outline" onClick={onCancel} disabled={saving}>Cancel</Button>
        </div>
      </form>
    </SectionCard>
  );
}

const MONTHS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1).padStart(2, "0"),
  label: new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(Date.UTC(2000, i, 1)),
}));

/**
 * Month and year dropdowns. Not <input type="month">: Safari and Firefox show that as a
 * plain text box, where "2028" gets typed and the backend rejects it.
 * value is "2027-05", "" when cleared, or "2027-" / "-05" while only one is picked.
 */
function GraduationField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [year = "", month = ""] = value.split("-");
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 15 }, (_, i) => String(thisYear - 6 + i));
  // Keep a saved year that's outside the range
  if (year && !years.includes(year)) years.unshift(year);
  const update = (y: string, m: string) => onChange(y || m ? `${y}-${m}` : "");
  return (
    <div className="grid grid-cols-2 gap-3">
      <Select label="Graduation month" value={month} onChange={(e) => update(year, e.target.value)}>
        <option value="">Month</option>
        {MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
      </Select>
      <Select label="Graduation year" value={year} onChange={(e) => update(e.target.value, month)}>
        <option value="">Year</option>
        {years.map((y) => <option key={y} value={y}>{y}</option>)}
      </Select>
    </div>
  );
}
