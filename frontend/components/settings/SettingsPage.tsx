"use client";

import { useState } from "react";
import { Bell, Palette } from "lucide-react";
import { TopBar } from "@/components/layout/TopBar";
import { SectionCard } from "@/components/ui/SectionCard";
import { AppearanceBar } from "./AppearanceBar";

export function SettingsPage({ role }: { role: "student" | "professor" }) {
  const [enabled, setEnabled] = useState(true);

  return <>
    <TopBar title="Settings" subtitle="Manage your preferences." />
    <div className="grid max-w-3xl gap-5">
      <SectionCard title={<><Bell size={18} aria-hidden /> Email notifications</>}>
        <div className="flex items-center justify-between gap-4 rounded-row border border-glass-border bg-glass-subtle px-4 py-4">
          <div>
            <h3 className="text-sm font-semibold text-fg">Moment emails</h3>
            <p className="mt-1 text-sm text-muted">{role === "professor"
              ? "Get an email when a student requests a vouch."
              : "Get an email when a professor confirms or declines your moment."}</p>
          </div>
          <button type="button" role="switch" aria-label="Moment emails" aria-checked={enabled}
            onClick={() => setEnabled((value) => !value)}
            className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 ${enabled ? "bg-accent-fill" : "bg-muted/40"}`}>
            <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-transform ${enabled ? "left-1 translate-x-5" : "left-1"}`} />
          </button>
        </div>
        <p className="mt-3 text-xs text-muted">Account and access emails are always sent. In-app notifications are unaffected.</p>
        <p className="mt-2 text-xs text-muted">Preview only: this switch does not yet save your preference or change email delivery.</p>
      </SectionCard>
      <SectionCard title={<><Palette size={18} aria-hidden /> Display</>}>
        <AppearanceBar />
      </SectionCard>
    </div>
  </>;
}
