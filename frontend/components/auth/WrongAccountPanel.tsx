"use client";

import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

import { AuthPanelHeader } from "@/components/layout/AuthLayout";
import { buttonStyles } from "@/components/ui/Button";
import { IconTile } from "@/components/ui/IconTile";
import { UNIVERSITY_EMAIL_DOMAIN } from "@/lib/supabase";
import type { Role } from "@/lib/types";

/** Shown when Google sign-in used an account outside the university's domain (see proxy.ts) */
export function WrongAccountPanel({ role }: { role: Role }) {
  // Supabase also puts the error in the URL's #fragment, which the redirect keeps. Drop it.
  useEffect(() => {
    if (window.location.hash) history.replaceState(null, "", window.location.pathname);
  }, []);

  return (
    <div role="alert">
      <IconTile icon={ShieldAlert} color="amber" />
      <div className="mt-4">
        <AuthPanelHeader
          title="This is not a UMass account"
          helper={`Please use a UMass account. Sign in with your @${UNIVERSITY_EMAIL_DOMAIN} email instead.`}
        />
      </div>
      <Link href={`/${role}/login`} className={buttonStyles({ size: "lg", className: "w-full" })}>
        Sign in with a UMass account
      </Link>
    </div>
  );
}
