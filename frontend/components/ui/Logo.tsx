import Image from "next/image";
import Link from "next/link";

import { cn } from "@/lib/cn";
import logo from "@/public/brand/logo.png";

type LogoProps = {
  /** Height of the logo mark in px */
  size?: number;
  /** Hide the "Vouch" text and show only the mark */
  markOnly?: boolean;
  /** Where clicking the logo goes; pass null to render it without a link */
  href?: string | null;
  className?: string;
};

/** The Vouch app logo. Use this everywhere instead of importing the image directly. */
export function Logo({ size = 28, markOnly = false, href = "/", className }: LogoProps) {
  const content = (
    <>
      <Image
        src={logo}
        alt={markOnly ? "Vouch" : ""}
        width={size}
        height={size}
        // Always above the fold, so don't wait for lazy loading
        loading="eager"
        // The PNG has square corners behind its rounded shape, so clip them off
        className="shrink-0 rounded-[22%]"
      />
      {!markOnly && (
        <span className="text-[22px] leading-none font-extrabold tracking-tight text-fg">Vouch</span>
      )}
    </>
  );

  const classes = cn("inline-flex items-center gap-2.5", className);

  if (href === null) return <span className={classes}>{content}</span>;

  return (
    <Link href={href} className={classes} aria-label={markOnly ? "Vouch home" : undefined}>
      {content}
    </Link>
  );
}
