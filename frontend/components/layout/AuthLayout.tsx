import { ArrowLeft, CircleCheck, FileText, GraduationCap, type LucideIcon, Star } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { AuroraBackground } from "@/components/layout/AuroraBackground";
import { IconTile } from "@/components/ui/IconTile";
import { Logo } from "@/components/ui/Logo";
import type { Role, TileColor } from "@/lib/types";

const COPY: Record<Role, { headline: string; subtext: string; bubbles: { icon: LucideIcon; color: TileColor }[] }> = {
  student: {
    headline: "Build your academic story.",
    subtext: "Log what you do, get it confirmed, and generate strong letters of recommendation.",
    bubbles: [
      { icon: FileText, color: "blue" },
      { icon: GraduationCap, color: "green" },
      { icon: CircleCheck, color: "amber" },
    ],
  },
  professor: {
    headline: "Support your students' success.",
    subtext: "Review and confirm their academic contributions to help them get strong recommendations.",
    bubbles: [
      { icon: FileText, color: "blue" },
      { icon: Star, color: "purple" },
    ],
  },
};

/**
 * Login, logout, and reset-password pages: the role's headline on the left, a glass panel on the
 * right holding `children`. Sets `data-role` itself, since these pages sit outside AppShell.
 */
export function AuthLayout({ role, children }: { role: Role; children: ReactNode }) {
  const { headline, subtext, bubbles } = COPY[role];

  return (
    <main
      data-role={role}
      className="relative isolate flex min-h-screen flex-col items-center justify-center gap-10 px-4 py-16 lg:flex-row lg:gap-20"
    >
      <AuroraBackground />

      <div className="flex max-w-md animate-rise flex-col items-center text-center motion-reduce:animate-none lg:items-start lg:text-left">
        <Logo />
        <h1 className="mt-8 text-[40px] leading-tight font-semibold tracking-tight text-fg">{headline}</h1>
        <p className="mt-3 text-base text-muted">{subtext}</p>
        <div className="mt-8 flex gap-3" aria-hidden>
          {bubbles.map(({ icon, color }, i) => (
            <IconTile key={i} icon={icon} color={color} size="lg" variant="vivid" />
          ))}
        </div>
      </div>

      {/* Animate the glass panel itself, never a wrapper around it */}
      <div
        style={{ animationDelay: "150ms" }}
        className="glass w-full max-w-[440px] animate-rise rounded-panel p-8 shadow-glass motion-reduce:animate-none sm:p-10"
      >
        {children}
      </div>

      <Link
        href="/"
        className="absolute top-6 left-6 inline-flex items-center gap-1.5 text-sm text-muted transition-colors duration-300 ease-smooth hover:text-fg"
      >
        <ArrowLeft size={16} strokeWidth={1.75} aria-hidden />
        Choose a different role
      </Link>
    </main>
  );
}

/** Title + helper text at the top of the AuthLayout panel */
export function AuthPanelHeader({ title, helper }: { title: string; helper: ReactNode }) {
  return (
    <>
      <h2 className="text-xl font-semibold tracking-tight text-fg">{title}</h2>
      <p className="mt-1 mb-6 text-sm text-muted">{helper}</p>
    </>
  );
}

/** The accent text link used in the auth panel's footer ("Sign up", "Forgot password?") */
export const authLinkStyles =
  "cursor-pointer font-medium text-accent transition-colors duration-200 hover:text-accent-hover focus-visible:underline focus-visible:outline-none";
