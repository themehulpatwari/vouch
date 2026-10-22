import { ArrowRight } from "lucide-react";
import Link from "next/link";

/** The "View all →" pill in SectionCard headers */
export function ViewAllLink({ href, label = "View all" }: { href: string; label?: string }) {
  return (
    <Link
      href={href}
      className="group inline-flex h-8 items-center gap-1 rounded-full px-3 text-[13px] font-medium text-accent transition-colors duration-300 ease-smooth hover:bg-glass-strong focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:outline-none"
    >
      {label}
      <ArrowRight
        size={14}
        strokeWidth={2}
        aria-hidden
        className="transition-transform duration-300 ease-smooth group-hover:translate-x-0.5"
      />
    </Link>
  );
}
