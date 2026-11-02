"use client";

import { Clock, CloudOff, ShieldAlert, Wrench } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ProfessorApprovalForm } from "@/components/auth/ProfessorApprovalForm";
import { AuthPanelHeader } from "@/components/layout/AuthLayout";
import { Button, buttonStyles } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { IconTile } from "@/components/ui/IconTile";
import { checkSession } from "@/lib/auth";
import { errorMessage, formatDate } from "@/lib/format";
import { getProfessorVerification, isVerificationAvailable } from "@/lib/professor-verification";
import { UNIVERSITY_EMAIL_DOMAIN } from "@/lib/supabase";

type State =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "wrong-domain"; email: string }
  | { status: "error"; message: string }
  | { status: "pending"; email: string; submittedAt?: string }
  | { status: "none" };

const DASHBOARD = "/professor/dashboard";
const signOutLink = buttonStyles({ variant: "ghost", size: "lg", className: "w-full" });

/**
 * /professor/verify: checks a signed-in professor account. Approved → dashboard.
 * Pending request → "being reviewed" notice. No request → ProfessorApprovalForm.
 */
export function ProfessorVerificationPanel() {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<State | null> {
      if (!isVerificationAvailable()) return { status: "unavailable" };

      const session = await checkSession();
      if (session.status === "signed-out") {
        router.replace("/professor/login");
        return null;
      }
      if (session.status !== "ready") return session;

      const { status, submittedAt } = await getProfessorVerification();
      if (status === "approved") {
        router.replace(DASHBOARD);
        return null;
      }
      return status === "pending" ? { status, email: session.user.email, submittedAt } : { status };
    }

    load()
      .then((next) => {
        if (!cancelled && next) setState(next);
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: "error", message: errorMessage(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, router]);

  if (state.status === "loading") {
    return <AuthPanelHeader title="Checking your account…" helper="This only takes a second." />;
  }

  // Eric's form, unchanged. The backend should tie the request to the signed-in account's token.
  if (state.status === "none") return <ProfessorApprovalForm />;

  if (state.status === "pending") {
    return (
      <div role="status">
        <IconTile icon={Clock} color="amber" />
        <div className="mt-4">
          <AuthPanelHeader
            title="Your request is being reviewed"
            helper={
              <>
                {state.submittedAt
                  ? `You requested professor access on ${formatDate(state.submittedAt)}.`
                  : "You've already requested professor access."}{" "}
                An administrator will reply to{" "}
                <strong className="wrap-break-word">{state.email}</strong>.
              </>
            }
          />
        </div>
        <p className="mb-6 text-sm text-muted">
          You&apos;ll be able to use the professor dashboard once your request is approved.
        </p>
        <Link href="/professor/logout" className={signOutLink}>
          Sign out
        </Link>
      </div>
    );
  }

  if (state.status === "wrong-domain") {
    return (
      <>
        <IconTile icon={ShieldAlert} color="amber" />
        <div className="mt-4">
          <AuthPanelHeader
            title="Use your university account"
            helper={`${state.email || "This account"} isn't a @${UNIVERSITY_EMAIL_DOMAIN} address. Sign in with your school account instead.`}
          />
        </div>
        <Link href="/professor/logout" className={buttonStyles({ size: "lg", className: "w-full" })}>
          Use a different account
        </Link>
      </>
    );
  }

  if (state.status === "unavailable") {
    return (
      <>
        <IconTile icon={Wrench} color="purple" />
        <div className="mt-4">
          <AuthPanelHeader
            title="Professor verification isn't on yet"
            helper="Accounts aren't checked until the verification service is ready."
          />
        </div>
        <Link href={DASHBOARD} className={buttonStyles({ size: "lg", className: "w-full" })}>
          Continue to dashboard
        </Link>
      </>
    );
  }

  return (
    <>
      <IconTile icon={CloudOff} color="amber" />
      <div className="mt-4">
        <AuthPanelHeader title="Couldn't check your account" helper="Check your connection and try again." />
      </div>
      <FormMessage tone="error">{state.message}</FormMessage>
      <div className="mt-4 flex flex-col gap-2">
        <Button
          size="lg"
          className="w-full"
          onClick={() => {
            setState({ status: "loading" });
            setAttempt((a) => a + 1);
          }}
        >
          Try again
        </Button>
        <Link href="/professor/logout" className={signOutLink}>
          Sign out
        </Link>
      </div>
    </>
  );
}
