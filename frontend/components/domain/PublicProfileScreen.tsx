"use client";

import { FileCheck2, UserRoundX } from "lucide-react";

import { MomentRow } from "@/components/domain/MomentRow";
import { ProfileDetails } from "@/components/domain/StudentProfileScreen";
import { AuroraBackground } from "@/components/layout/AuroraBackground";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormMessage } from "@/components/ui/FormMessage";
import { Logo } from "@/components/ui/Logo";
import { SectionCard } from "@/components/ui/SectionCard";
import { usePublicProfile } from "@/lib/student-profiles";

/** The read-only page a student shares (/p/{shareToken}). No sign-in needed. */
export function PublicProfileScreen({ shareToken }: { shareToken: string }) {
  const { data: profile, loaded, error, notFound } = usePublicProfile(shareToken);
  return (
    <main data-role="student" className="relative isolate min-h-screen px-4 py-8 sm:px-8">
      <AuroraBackground />
      <div className="mx-auto max-w-5xl space-y-5">
        <Logo />
        {error ? <FormMessage tone="error">{error}</FormMessage> : !loaded ? <p role="status" className="text-sm text-muted">Loading profile…</p> : notFound || !profile ? (
          <SectionCard title="Profile not found" className="animate-rise motion-reduce:animate-none">
            <EmptyState icon={UserRoundX} color="amber" title="This link doesn’t match a student profile" description="Check that you have the whole link, or ask the student to send it again." />
          </SectionCard>
        ) : <>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-fg">{profile.fullName}</h1>
          <ProfileDetails name={profile.fullName} avatarUrl={profile.avatarUrl} profile={profile} />
          <SectionCard title={`Confirmed moments (${profile.moments.length})`}>
            {profile.moments.length ? (
              <div className="space-y-3">{profile.moments.map((moment) => (
                <MomentRow key={moment.id} moment={{ ...moment, status: "confirmed" }} person={moment.professorName ? `Confirmed by ${moment.professorName}` : undefined} />
              ))}</div>
            ) : <EmptyState icon={FileCheck2} color="green" title="No confirmed moments yet" description="Moments show here once a professor confirms them." />}
          </SectionCard>
        </>}
      </div>
    </main>
  );
}
