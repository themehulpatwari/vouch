import { ArrowRight, GraduationCap, UserRound } from "lucide-react";
import Link from "next/link";

import { AuroraBackground } from "@/components/layout/AuroraBackground";
import { Logo } from "@/components/ui/Logo";
import type { Role } from "@/lib/types";

// Entry point: each role has its own login page
const ROLES: { role: Role; title: string; description: string; href: string; icon: typeof UserRound }[] = [
  {
    role: "student",
    title: "I'm a student",
    description: "Log moments and request recommendation letters.",
    href: "/student/login",
    icon: GraduationCap,
  },
  {
    role: "professor",
    title: "I'm a professor",
    description: "Review and confirm student contributions.",
    href: "/professor/login",
    icon: UserRound,
  },
];

export default function Home() {
  return (
    // Professor aurora behind the page; each card below still uses its own role's accent
    <main
      data-role="professor"
      className="relative isolate flex min-h-screen flex-col items-center justify-center px-4 py-12"
    >
      <AuroraBackground />
      <div className="flex animate-rise flex-col items-center motion-reduce:animate-none">
        <Logo size={64} markOnly href={null} className="drop-shadow-[0_12px_24px_color-mix(in_srgb,var(--accent)_35%,transparent)]" />
        <h1 className="mt-6 text-center text-[40px] leading-tight font-semibold tracking-tight text-fg">
          Welcome to Vouch
        </h1>
        <p className="mt-2 text-center text-base text-muted">Choose how you&apos;re signing in.</p>
      </div>

      <div className="mt-10 grid w-full max-w-xl gap-4 sm:grid-cols-2">
        {ROLES.map(({ role, title, description, href, icon: Icon }, i) => (
          // Each card takes its own role's accent color
          <Link
            key={role}
            href={href}
            data-role={role}
            style={{ animationDelay: `${150 + i * 90}ms` }}
            className="glass group animate-rise rounded-card p-6 shadow-glass transition-[box-shadow,translate] duration-500 ease-smooth hover:-translate-y-1 hover:shadow-glass-hover focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:outline-none motion-reduce:animate-none"
          >
            <span className="flex size-12 items-center justify-center rounded-row bg-linear-to-br from-accent-fill/70 to-accent-fill text-accent-fg shadow-[0_8px_20px_-8px_var(--accent)] ring-1 ring-highlight/50 ring-inset">
              <Icon size={22} strokeWidth={2} aria-hidden />
            </span>
            <span className="mt-4 flex items-center gap-1.5 text-base font-semibold text-fg">
              {title}
              <ArrowRight
                size={16}
                strokeWidth={1.75}
                aria-hidden
                className="text-accent transition-transform duration-300 ease-smooth group-hover:translate-x-1"
              />
            </span>
            <span className="mt-1 block text-sm text-muted">{description}</span>
          </Link>
        ))}
      </div>
    </main>
  );
}
