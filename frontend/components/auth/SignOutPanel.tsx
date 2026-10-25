"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { AuthPanelHeader } from "@/components/layout/AuthLayout";
import { Button, buttonStyles } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { signOut } from "@/lib/auth";
import { errorMessage } from "@/lib/format";
import type { Role } from "@/lib/types";

/** The logout page's panel: signs out on arrival, then offers the way back in */
export function SignOutPanel({ role }: { role: Role }) {
  const [state, setState] = useState<"working" | "done" | { error: string }>("working");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    signOut()
      .then(() => setState("done"))
      .catch((error: unknown) => setState({ error: errorMessage(error) }));
  }, [attempt]);

  if (state === "working") {
    return <AuthPanelHeader title="Signing you out…" helper="This only takes a second." />;
  }

  if (state !== "done") {
    return (
      <>
        <AuthPanelHeader title="Couldn't sign you out" helper="Check your connection and try again." />
        <FormMessage tone="error">{state.error}</FormMessage>
        <Button
          size="lg"
          className="mt-4 w-full"
          onClick={() => {
            setState("working");
            setAttempt((a) => a + 1);
          }}
        >
          Try again
        </Button>
      </>
    );
  }

  return (
    <>
      <AuthPanelHeader title="You're signed out" helper="Thanks for using Vouch. See you next time." />
      <div className="flex flex-col gap-2">
        <Link href={`/${role}/login`} className={buttonStyles({ size: "lg", className: "w-full" })}>
          Sign in again
        </Link>
        <Link href="/" className={buttonStyles({ variant: "ghost", size: "lg", className: "w-full" })}>
          Back to home
        </Link>
      </div>
    </>
  );
}
