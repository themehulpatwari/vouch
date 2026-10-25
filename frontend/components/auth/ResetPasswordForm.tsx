"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { AuthPanelHeader } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { updatePassword } from "@/lib/auth";
import { errorMessage } from "@/lib/format";
import type { Role } from "@/lib/types";

/** Where the "reset your password" email lands. The link has already signed the user in. */
export function ResetPasswordForm({ role }: { role: Role }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirm) {
      setError("The passwords don't match.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await updatePassword(password);
      router.push(`/${role}/dashboard`);
    } catch (e) {
      // Usually an expired link: there's no session to update
      setError(errorMessage(e));
      setPending(false);
    }
  }

  return (
    <>
      <AuthPanelHeader title="Set a new password" helper="Choose a password you haven't used here before." />
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <PasswordInput
          label="New password"
          autoComplete="new-password"
          minLength={6}
          hint="At least 6 characters."
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <PasswordInput
          label="Confirm new password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        {error && <FormMessage tone="error">{error}</FormMessage>}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? "Saving…" : "Save Password"}
        </Button>
      </form>
    </>
  );
}
