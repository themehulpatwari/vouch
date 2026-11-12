"use client";

import { CloudOff, Inbox, LogIn, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormMessage } from "@/components/ui/FormMessage";
import { getPendingApprovals, reviewApproval, type PendingApproval } from "@/lib/admin";
import { ApiError } from "@/lib/api";
import { checkSession } from "@/lib/auth";
import { errorMessage, formatDate } from "@/lib/format";

type State =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "not-admin" }
  | { status: "error"; message: string }
  | { status: "ready"; requests: PendingApproval[] };

/**
 * /admin: the professor access requests waiting for review, with Approve and Reject.
 * The backend decides who's an admin; this only shows what it answers.
 */
export function ApprovalQueue() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  // Per-request: the id being reviewed, and any error to show on that card
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<State> {
      const session = await checkSession();
      if (session.status === "signed-out") return { status: "signed-out" };
      if (session.status === "wrong-domain") return { status: "not-admin" };
      if (session.status === "error") return session;
      try {
        return { status: "ready", requests: await getPendingApprovals() };
      } catch (error) {
        if (error instanceof ApiError && error.status === 403) return { status: "not-admin" };
        throw error;
      }
    }

    load()
      .then((next) => {
        if (!cancelled) setState(next);
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: "error", message: errorMessage(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  function removeRequest(id: string) {
    setState((current) =>
      current.status === "ready" ? { ...current, requests: current.requests.filter((r) => r.id !== id) } : current,
    );
  }

  async function review(request: PendingApproval, action: "approve" | "reject") {
    if (action === "reject" && !window.confirm(`Reject ${request.full_name}'s request?`)) return;
    setBusyId(request.id);
    setNotice("");
    setRowErrors((current) => ({ ...current, [request.id]: "" }));
    try {
      await reviewApproval(request.id, action);
      removeRequest(request.id);
      setNotice(`${action === "approve" ? "Approved" : "Rejected"} ${request.full_name}.`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        // Another admin got to it first, so it isn't pending anymore
        removeRequest(request.id);
        setNotice(`${request.full_name}'s request was already reviewed.`);
      } else {
        setRowErrors((current) => ({ ...current, [request.id]: errorMessage(error) }));
      }
    } finally {
      setBusyId(null);
    }
  }

  if (state.status === "loading") return <p className="text-sm text-muted">Loading requests…</p>;

  if (state.status === "signed-out") {
    return (
      <Card>
        <EmptyState
          icon={LogIn}
          color="blue"
          title="Sign in first"
          description="Sign in with your admin account, then come back to this page."
          action={
            <Link href="/student/login" className={buttonStyles({ size: "sm" })}>
              Sign in
            </Link>
          }
        />
      </Card>
    );
  }

  if (state.status === "not-admin") {
    return (
      <Card>
        <EmptyState
          icon={ShieldAlert}
          color="amber"
          title="This account isn't an admin"
          description="Only admin accounts can review professor requests."
        />
      </Card>
    );
  }

  if (state.status === "error") {
    return (
      <Card>
        <EmptyState
          icon={CloudOff}
          color="amber"
          title="Couldn't load requests"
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
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {notice && <FormMessage tone="info">{notice}</FormMessage>}

      {state.requests.length === 0 ? (
        <Card>
          <EmptyState icon={Inbox} color="green" title="No requests waiting" />
        </Card>
      ) : (
        state.requests.map((request) => (
          <Card
            key={request.id}
            className="animate-rise p-5 motion-reduce:animate-none"
            aria-label={`Request from ${request.full_name}`}>
            <p className="font-medium text-fg">{request.full_name}</p>
            <p className="text-sm text-muted">
              {request.email} · {request.title}, {request.department}
            </p>
            <p className="mt-3 text-sm whitespace-pre-line text-fg-secondary">{request.reason}</p>
            <p className="mt-3 text-xs text-muted">Requested {formatDate(request.created_at)}</p>

            {rowErrors[request.id] && (
              <div className="mt-3">
                <FormMessage tone="error">{rowErrors[request.id]}</FormMessage>
              </div>
            )}

            <div className="mt-4 flex gap-2">
              <Button
                size="sm"
                variant="success"
                disabled={busyId !== null}
                onClick={() => review(request, "approve")}
              >
                Approve
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={busyId !== null}
                onClick={() => review(request, "reject")}
              >
                Reject
              </Button>
            </div>
          </Card>
        ))
      )}
    </div>
  );
}
