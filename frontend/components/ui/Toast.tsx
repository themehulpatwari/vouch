"use client";

import { X } from "lucide-react";
import { useEffect, useEffectEvent } from "react";

type ToastProps = {
  message: string;
  /** Optional inline action, e.g. Undo */
  action?: { label: string; onClick: () => void };
  onDismiss: () => void;
  /** Milliseconds before it hides itself */
  duration?: number;
};

/**
 * A short message at the bottom of the screen. Render it conditionally and give it
 * a new `key` per message so the timer restarts.
 */
export function Toast({ message, action, onDismiss, duration = 5000 }: ToastProps) {
  const dismiss = useEffectEvent(onDismiss);

  useEffect(() => {
    const timer = setTimeout(dismiss, duration);
    return () => clearTimeout(timer);
  }, [duration]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-30 flex justify-center px-4">
      <div
        role="status"
        className="pointer-events-auto flex animate-toast-in items-center gap-2 rounded-full bg-fg/85 py-2 pr-2 pl-5 text-sm text-surface shadow-overlay backdrop-blur-xl backdrop-saturate-150 motion-reduce:animate-none"
      >
        <span>{message}</span>
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="ml-1 cursor-pointer rounded-full bg-surface/15 px-3 py-1 font-semibold transition-colors duration-200 hover:bg-surface/25 focus-visible:ring-2 focus-visible:ring-surface/40 focus-visible:outline-none"
          >
            {action.label}
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="flex size-7 cursor-pointer items-center justify-center rounded-full text-subtle transition-colors hover:bg-surface/15 hover:text-surface"
        >
          <X size={16} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
