"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";

import { AuthPanelHeader, authLinkStyles } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { IconTile } from "@/components/ui/IconTile";
import { Input, Textarea } from "@/components/ui/Input";
import { ApiError } from "@/lib/api";
import { approvalRequestsAvailable, submitProfessorApprovalRequest, validateApprovalRequest, type ApprovalErrors, type ApprovalField, type ProfessorApprovalRequest } from "@/lib/professor-approval";
import { UNIVERSITY_EMAIL_DOMAIN } from "@/lib/supabase";

const EMPTY: ProfessorApprovalRequest = { full_name: "", email: "", department: "", title: "", reason: "" };

export function ProfessorApprovalForm() {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<ApprovalErrors>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const submitting = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  function change(field: ApprovalField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const nextErrors = validateApprovalRequest(values);
    setErrors(nextErrors);
    setError("");
    if (Object.keys(nextErrors).length) {
      const first = Object.keys(nextErrors)[0];
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      await submitProfessorApprovalRequest(values);
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409
        ? "An approval request already exists for this email. Please wait for the administrator’s response."
        : err instanceof Error ? err.message : "Your request could not be sent. Please try again.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  function fieldProps(field: ApprovalField) {
    return {
      id: `approval-${field}`,
      name: field,
      value: values[field],
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change(field, event.target.value),
      required: true,
      "aria-invalid": Boolean(errors[field]),
      "aria-describedby": errors[field] ? `approval-${field}-error` : undefined,
    };
  }

  function fieldError(field: ApprovalField) {
    return errors[field] && <p id={`approval-${field}-error`} className="-mt-2 text-xs text-danger">{errors[field]}</p>;
  }

  if (sent) return (
    <div role="status">
      <IconTile icon={CircleCheck} color="green" />
      <div className="mt-4">
        <AuthPanelHeader title="Approval request submitted" helper={<>An administrator will review your request for professor access. Watch <strong className="wrap-break-word">{values.email.trim().toLowerCase()}</strong> for a response.</>} />
      </div>
      <p className="mb-6 text-sm text-muted">Submitting a request does not grant professor access. You’ll need administrator approval first.</p>
      <Link href="/professor/login" className={authLinkStyles}>Back to professor sign in</Link>
    </div>
  );

  return (
    <>
      <AuthPanelHeader title="Request professor access" helper="Tell us about your teaching role so an administrator can review your request." />
      {!approvalRequestsAvailable && <div className="mb-5"><FormMessage tone="info">Approval requests are not open yet. You can preview the form, but requests cannot be sent.</FormMessage></div>}
      <form ref={formRef} onSubmit={submit} noValidate aria-label="Professor approval request" aria-busy={busy}>
        <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
          <legend className="sr-only">Professor details — all fields are required</legend>
          <p className="text-xs text-muted">All fields are required.</p>
          <Input label="Full name" autoComplete="name" maxLength={100} {...fieldProps("full_name")} />
          {fieldError("full_name")}
          <Input label="Institutional email" type="email" autoComplete="email" maxLength={254} placeholder={`you@${UNIVERSITY_EMAIL_DOMAIN}`} {...fieldProps("email")} />
          {fieldError("email")}
          <Input label="Department" autoComplete="organization" maxLength={100} placeholder="e.g. Computer Science" {...fieldProps("department")} />
          {fieldError("department")}
          <Input label="Academic title" autoComplete="organization-title" maxLength={100} placeholder="e.g. Assistant Professor" {...fieldProps("title")} />
          {fieldError("title")}
          <Textarea label="Reason for requesting access" maxLength={1000} placeholder="Describe your teaching role and how you plan to support students on Vouch." {...fieldProps("reason")} />
          {fieldError("reason")}
          <p className="-mt-2 text-right text-xs text-muted">{values.reason.length}/1,000 characters</p>
          {error && <FormMessage tone="error">{error}</FormMessage>}
          <Button type="submit" size="lg" className="w-full" disabled={busy || !approvalRequestsAvailable}>{busy ? "Submitting request…" : "Submit approval request"}</Button>
        </fieldset>
      </form>
      <p className="mt-6 text-center text-sm text-muted">Already approved? <Link href="/professor/login" className={authLinkStyles}>Sign in</Link></p>
    </>
  );
}
