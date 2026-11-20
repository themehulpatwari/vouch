import { type NextRequest, NextResponse } from "next/server";

/**
 * Google sign-in errors come back to the role's dashboard as `?error=...` (lib/auth.ts
 * signInWithGoogle). Catch them here, before the dashboard renders, so it doesn't flash before
 * sending the user to sign in. A non-UMass account (rejected by the sign-up hook in
 * backend/supabase/migrations/20261025000000_initial_schema.sql) gets its own page.
 */
export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const role = pathname.startsWith("/professor") ? "professor" : "student";
  const notUniversity = searchParams.get("error_description")?.includes("accounts are allowed");

  return NextResponse.redirect(new URL(`/${role}/${notUniversity ? "wrong-account" : "login"}`, request.url));
}

export const config = {
  // Only app pages, and only when Supabase sent back an error
  matcher: [
    { source: "/student/:path*", has: [{ type: "query", key: "error" }] },
    { source: "/professor/:path*", has: [{ type: "query", key: "error" }] },
  ],
};
