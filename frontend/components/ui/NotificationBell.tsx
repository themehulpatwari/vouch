import { Bell } from "lucide-react";

import { cn } from "@/lib/cn";

export function NotificationBell({ hasUnread = false }: { hasUnread?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        "glass-strong group relative flex size-10 cursor-pointer items-center justify-center rounded-full text-fg shadow-glass",
        "transition-[box-shadow,scale] duration-300 ease-smooth hover:shadow-glass-hover active:scale-95",
        "focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:outline-none",
      )}
      aria-label={hasUnread ? "Notifications (unread)" : "Notifications"}
    >
      <Bell
        size={18}
        strokeWidth={1.75}
        className="origin-top transition-transform duration-500 ease-smooth group-hover:rotate-12"
      />
      {hasUnread && (
        <span className="absolute top-2 right-2.5 flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-danger opacity-60 motion-reduce:animate-none" />
          <span className="relative inline-flex size-2 rounded-full bg-danger ring-2 ring-white" />
        </span>
      )}
    </button>
  );
}
