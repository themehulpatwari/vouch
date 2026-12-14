"use client";

import { Pencil, Save, Trash2, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { LinksField } from "@/components/domain/LinksField";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { deleteMoment } from "@/lib/data/moments";
import { errorMessage } from "@/lib/format";
import { changesFrom, editMoment, formFrom, type MomentForm } from "@/lib/moment-edit";
import { MOMENT_TYPES } from "@/lib/moment-types";
import { UNIVERSITY_EMAIL_DOMAIN } from "@/lib/supabase";
import type { MomentRecord, MomentType } from "@/lib/types";

/** Today in the user's time zone, as "2026-10-25" */
const today = () => new Date().toLocaleDateString("en-CA");

type MomentEditorProps = {
  moment: MomentRecord;
  /** Called with the moment as the backend saved it */
  onSaved: (moment: MomentRecord) => void;
};

/**
 * The student's edit and delete actions on a moment's page. A pending moment can be edited freely.
 * A confirmed or declined one gets a warning first: saving sends it back to the professor.
 */
export function MomentEditor({ moment, onSaved }: MomentEditorProps) {
  const router = useRouter();
  const [form, setForm] = useState<MomentForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const needsReapproval = moment.status !== "pending";
  const professor = moment.professorName ? `Prof. ${moment.professorName}` : "your professor";

  function open() {
    setForm(formFrom(moment));
    setError(null);
    setNotice(null);
  }

  function update<K extends keyof MomentForm>(key: K, value: MomentForm[K]) {
    setForm((current) => current && { ...current, [key]: value });
  }

  async function remove() {
    if (!window.confirm(`Permanently delete “${moment.title}”? This also removes it from your professor’s view.`)) return;

    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      await deleteMoment(moment.id);
      router.replace("/student/moments");
    } catch (error) {
      setError(errorMessage(error));
      setDeleting(false);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    const changes = changesFrom(moment, form);
    if (Object.keys(changes).length === 0) {
      // Nothing to send, so a confirmation isn't undone for no reason
      setForm(null);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const saved = await editMoment(moment.id, changes);
      const reviewer = saved.professorName ? `Prof. ${saved.professorName}` : "your professor";
      setNotice(
        needsReapproval
          ? `Saved. It's pending again until ${reviewer} approves the new version.`
          : `Saved. ${reviewer} will see the new version.`,
      );
      setForm(null);
      onSaved(saved);
    } catch (e) {
      // Keep the form open with what they typed
      setError(errorMessage(e));
    }
    setSaving(false);
  }

  if (!form) {
    return (
      <div className="mt-5 flex flex-col gap-3">
        {notice && <FormMessage tone="info">{notice}</FormMessage>}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="grow sm:grow-0" onClick={open} disabled={deleting}>
            <Pencil strokeWidth={1.75} aria-hidden />
            Edit moment
          </Button>
          <Button variant="danger" className="grow sm:grow-0" onClick={remove} disabled={deleting}>
            <Trash2 strokeWidth={1.75} aria-hidden />
            {deleting ? "Deleting…" : "Delete moment"}
          </Button>
        </div>
        {error && <FormMessage tone="error">{error}</FormMessage>}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-4 border-t border-glass-border pt-5">
      {needsReapproval && (
        <div role="note" className="flex gap-2.5 rounded-control bg-warning-soft px-3.5 py-2.5 text-sm text-warning">
          <TriangleAlert size={16} strokeWidth={1.75} aria-hidden className="mt-0.5 shrink-0" />
          <p>
            This moment is {moment.status}. Saving changes sends it back to {professor} for approval, and it won&apos;t
            count as confirmed until they approve it again.
          </p>
        </div>
      )}

      <Input
        label="What did you do?"
        required
        maxLength={120}
        value={form.title}
        onChange={(e) => update("title", e.target.value)}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select label="Type" value={form.type} onChange={(e) => update("type", e.target.value as MomentType)}>
          {Object.entries(MOMENT_TYPES).map(([value, { label }]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Input
          label="Course"
          required
          maxLength={20}
          value={form.courseCode}
          onChange={(e) => update("courseCode", e.target.value)}
        />
        <Input
          label="Date"
          type="date"
          required
          max={today()}
          value={form.date}
          onChange={(e) => update("date", e.target.value)}
        />
        <Input
          label="Professor's email"
          type="email"
          placeholder={`professor@${UNIVERSITY_EMAIL_DOMAIN}`}
          hint="Changing it sends the moment to that professor instead."
          required
          value={form.professorEmail}
          onChange={(e) => update("professorEmail", e.target.value)}
        />
      </div>
      <Textarea
        label="Details (optional)"
        maxLength={1000}
        value={form.description}
        onChange={(e) => update("description", e.target.value)}
      />
      <LinksField links={form.links} onChange={(links) => update("links", links)} disabled={saving} />

      {error && <FormMessage tone="error">{error}</FormMessage>}

      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={() => setForm(null)} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          <Save strokeWidth={2} aria-hidden />
          {saving ? "Saving…" : needsReapproval ? "Save and resend for approval" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
