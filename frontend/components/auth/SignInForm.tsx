"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";

import { AuthPanelHeader, authLinkStyles } from "@/components/layout/AuthLayout";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Divider } from "@/components/ui/Divider";
import { FormMessage } from "@/components/ui/FormMessage";
import { GoogleButton } from "@/components/ui/GoogleButton";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import {
  getSessionEmail,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOut,
  signUpWithEmail,
} from "@/lib/auth";
import { errorMessage } from "@/lib/format";
import { UNIVERSITY_EMAIL_DOMAIN } from "@/lib/supabase";
import type { Role } from "@/lib/types";

type Mode = "sign-in" | "sign-up" | "forgot";

// Google is the only sign-in method for now (email logins are off in Supabase too).
// Flip to true to bring back email + password, sign-up, and forgot password.
const EMAIL_SIGN_IN = false;

const COPY: Record<Role, { title: string; helper: string; emailPlaceholder: string; canSignUp: boolean }> = {
  student: {
    title: "Student Sign In",
    helper: "Use your school account to get started.",
    emailPlaceholder: `you@${UNIVERSITY_EMAIL_DOMAIN}`,
    canSignUp: true,
  },
  professor: {
    title: "Professor Sign In",
    helper: "Use your institutional account to continue.",
    emailPlaceholder: `professor@${UNIVERSITY_EMAIL_DOMAIN}`,
    // Professor accounts come from the department
    canSignUp: false,
  },
};

// Sign-up and forgot-password look the same on both roles; sign-in uses the role's COPY
const MODE_COPY: Record<Mode, { title?: string; helper?: string; submit: string }> = {
  "sign-in": { submit: "Sign In" },
  "sign-up": { title: "Create your account", helper: `Use your @${UNIVERSITY_EMAIL_DOMAIN} email.`, submit: "Create Account" },
  forgot: { title: "Reset your password", helper: "We'll email you a link to set a new one.", submit: "Send Reset Link" },
};

/** The login panel: Google, or email + password, plus sign-up (students) and forgot password */
export function SignInForm({ role }: { role: Role }) {
  const router = useRouter();
  const copy = COPY[role];
  const dashboard = `/${role}/dashboard`;

  const [mode, setMode] = useState<Mode>("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState<"google" | "email" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // The account this browser is already signed in as. Null when signed out.
  const [signedInAs, setSignedInAs] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);

  // Already signed in: ask whether to continue as that account or switch, instead of
  // skipping the login page (which silently kept the old account)
  useEffect(() => {
    let cancelled = false;
    getSessionEmail().then((email) => {
      if (!cancelled) setSignedInAs(email);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function onUseDifferentAccount() {
    setSwitching(true);
    setError(null);
    try {
      await signOut();
      setSignedInAs(null);
    } catch (e) {
      setError(errorMessage(e));
    }
    setSwitching(false);
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  async function onGoogle() {
    setPending("google");
    setError(null);
    try {
      // On success the browser is already leaving for Google
      await signInWithGoogle(role);
    } catch (e) {
      setError(errorMessage(e));
      setPending(null);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("email");
    setError(null);
    setNotice(null);
    try {
      if (mode === "forgot") {
        await sendPasswordReset(role, email);
        setNotice(`If ${email.trim()} has an account, a reset link is on its way.`);
      } else if (mode === "sign-up") {
        const confirmEmail = await signUpWithEmail(role, name, email, password);
        if (!confirmEmail) return router.push(dashboard);
        setNotice(`Check ${email.trim()} for a link to confirm your account.`);
      } else {
        await signInWithEmail(email, password);
        return router.push(dashboard);
      }
    } catch (e) {
      setError(errorMessage(e));
    }
    setPending(null);
  }

  if (signedInAs !== null) {
    return (
      <>
        <AuthPanelHeader
          title="You're already signed in"
          helper={
            <>
              This browser is signed in as{" "}
              <strong className="wrap-break-word">{signedInAs || "another account"}</strong>.
            </>
          }
        />
        {error && <FormMessage tone="error">{error}</FormMessage>}
        <div className="mt-4 flex flex-col gap-2">
          <Link href={dashboard} className={buttonStyles({ size: "lg", className: "w-full" })}>
            Continue to dashboard
          </Link>
          <Button variant="ghost" size="lg" className="w-full" disabled={switching} onClick={onUseDifferentAccount}>
            {switching ? "Signing out…" : "Use a different account"}
          </Button>
        </div>
      </>
    );
  }

  const modeCopy = MODE_COPY[mode];

  return (
    <>
      <AuthPanelHeader title={modeCopy.title ?? copy.title} helper={modeCopy.helper ?? copy.helper} />

      {mode !== "forgot" && (
        <>
          <GoogleButton pending={pending === "google"} disabled={pending !== null} onClick={onGoogle} />
          {EMAIL_SIGN_IN && <Divider label="or" className="my-5" />}
        </>
      )}

      <form onSubmit={onSubmit} className={EMAIL_SIGN_IN ? "flex flex-col gap-4" : "mt-4 flex flex-col gap-4"}>
        {EMAIL_SIGN_IN && mode === "sign-up" && (
          <Input
            label="Full name"
            name="name"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}
        {EMAIL_SIGN_IN && (
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder={copy.emailPlaceholder}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        )}
        {EMAIL_SIGN_IN && mode !== "forgot" && (
          <PasswordInput
            label="Password"
            name="password"
            autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
            minLength={mode === "sign-up" ? 6 : undefined}
            hint={mode === "sign-up" ? "At least 6 characters." : undefined}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}

        {error && <FormMessage tone="error">{error}</FormMessage>}
        {notice && <FormMessage tone="info">{notice}</FormMessage>}

        {EMAIL_SIGN_IN && (
          <Button type="submit" size="lg" className="w-full" disabled={pending !== null}>
            {pending === "email" ? "One moment…" : modeCopy.submit}
          </Button>
        )}
      </form>

      <div className="mt-6 flex flex-col items-center gap-2 text-sm text-muted">
        {role === "professor" && mode === "sign-in" && (
          <p>Need professor access? <Link href="/professor/request-approval" className={authLinkStyles}>Request approval</Link></p>
        )}
        {EMAIL_SIGN_IN && mode === "sign-in" && (
          <>
            <button type="button" className={authLinkStyles} onClick={() => switchMode("forgot")}>
              Forgot password?
            </button>
            {copy.canSignUp ? (
              <p>
                Don&apos;t have an account?{" "}
                <button type="button" className={authLinkStyles} onClick={() => switchMode("sign-up")}>
                  Sign up
                </button>
              </p>
            ) : (
              <p>
                Don&apos;t have an account? <span className="font-medium text-fg-secondary">Contact your department.</span>
              </p>
            )}
          </>
        )}
        {mode === "sign-up" && (
          <p>
            Already have an account?{" "}
            <button type="button" className={authLinkStyles} onClick={() => switchMode("sign-in")}>
              Sign in
            </button>
          </p>
        )}
        {mode === "forgot" && (
          <button type="button" className={authLinkStyles} onClick={() => switchMode("sign-in")}>
            Back to sign in
          </button>
        )}
      </div>
    </>
  );
}
