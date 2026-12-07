"use client";

import { CloudOff, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ComponentProps, createContext, type ReactNode, use, useEffect, useState } from "react";

import { ThemeProvider } from "@/components/settings/ThemeProvider";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { checkSession, onSignedOut, type SessionCheck } from "@/lib/auth";
import { errorMessage } from "@/lib/format";
import { getProfessorVerification, isVerificationAvailable } from "@/lib/professor-verification";
import { UNIVERSITY_EMAIL_DOMAIN } from "@/lib/supabase";
import type { CurrentUser, Role } from "@/lib/types";

const CurrentUserContext = createContext<CurrentUser | null>(null);

/** The signed-in user. Only works inside the (app) pages, which AuthGate wraps. */
export function useCurrentUser() {
  const user = use(CurrentUserContext);
  if (!user) throw new Error("useCurrentUser() must be called inside <AuthGate>");
  return user;
}

/**
 * Shows its children only once the backend accepts the session (GET /auth/me).
 * No session, or one the backend rejects, goes to the role's login page. Professor pages
 * also send accounts that aren't approved professors to /professor/verify.
 */
export function AuthGate({ role, children }: { role: Role; children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<SessionCheck | { status: "loading" }>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const loginPath = `/${role}/login`;

  useEffect(() => {
    let cancelled = false;
    checkSession()
      .then(async (result) => {
        if (cancelled) return;
        if (result.status === "signed-out") return router.replace(loginPath);
        // Professor pages need an approved professor account. Anyone else goes to
        // /professor/verify, which shows their request's status or the request form.
        if (result.status === "ready" && role === "professor" && isVerificationAvailable()) {
          const { status } = await getProfessorVerification();
          if (cancelled) return;
          if (status !== "approved") return router.replace("/professor/verify");
        }
        setState(result);
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: "error", message: errorMessage(error) });
      });
    // Signed out in another tab
    const unsubscribe = onSignedOut(() => router.replace(loginPath));
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [attempt, loginPath, role, router]);

  if (state.status === "ready") {
    return (
      <CurrentUserContext value={state.user}>
        <ThemeProvider key={state.user.id}>{children}</ThemeProvider>
      </CurrentUserContext>
    );
  }

  if (state.status === "wrong-domain") {
    return (
      <GateCard
        icon={ShieldAlert}
        color="amber"
        title="Use your university account"
        description={`${state.email || "This account"} isn't a @${UNIVERSITY_EMAIL_DOMAIN} address. Sign in with your school account instead.`}
        action={
          <Link href={`/${role}/logout`} className={buttonStyles({ size: "sm" })}>
            Use a different account
          </Link>
        }
      />
    );
  }

  if (state.status === "error") {
    return (
      <GateCard
        icon={CloudOff}
        color="amber"
        title="Couldn't load your account"
        description={state.message}
        action={
          <Button
            size="sm"
            onClick={() => {
              setState({ status: "loading" });
              setAttempt((a) => a + 1);
            }}
          >
            Try again
          </Button>
        }
      />
    );
  }

  return <PageSkeleton />;
}

/** A centered card with a message, for when the session can't be shown */
function GateCard(props: ComponentProps<typeof EmptyState>) {
  return (
    <Card className="mx-auto mt-[12vh] max-w-md animate-rise motion-reduce:animate-none">
      <EmptyState {...props} />
    </Card>
  );
}

const skeleton = "animate-pulse border border-glass-border bg-glass-subtle motion-reduce:animate-none";

/** Dashboard-shaped placeholder while the session is checked */
function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className={`${skeleton} mb-2 h-8 w-72 max-w-full rounded-control`} />
      <div className={`${skeleton} mb-7 h-4 w-96 max-w-full rounded-control`} />
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`${skeleton} h-28 rounded-card`} />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.15fr_1fr]">
        {[0, 1].map((i) => (
          <div key={i} className="flex flex-col gap-2">
            {[0, 1, 2, 3].map((j) => (
              <div key={j} className={`${skeleton} h-14 rounded-row`} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
