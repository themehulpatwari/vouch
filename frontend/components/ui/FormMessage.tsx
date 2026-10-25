import type { ReactNode } from "react";

/** Inline result line under a form: an error, or a "check your email" style notice */
export function FormMessage({ tone, children }: { tone: "error" | "info"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={
        tone === "error"
          ? "rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
          : "rounded-control bg-accent-soft px-3.5 py-2.5 text-sm text-fg-secondary"
      }
    >
      {children}
    </p>
  );
}
