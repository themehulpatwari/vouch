// Sign-in, sign-out, and the session check through Supabase.
// Components call these instead of Supabase directly.

import { applyTheme } from "@/lib/theme";
import { ApiError, getMe } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import { getSupabase, UNIVERSITY_EMAIL_DOMAIN } from "@/lib/supabase";
import type { CurrentUser, Role } from "@/lib/types";

export type SessionCheck =
  | { status: "signed-out" }
  | { status: "ready"; user: CurrentUser }
  | { status: "wrong-domain"; email: string }
  | { status: "error"; message: string };

/** How emails are compared everywhere: trimmed and lowercase */
export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function isUniversityEmail(email: string) {
  return normalizeEmail(email).endsWith(`@${UNIVERSITY_EMAIL_DOMAIN}`);
}

function requireUniversityEmail(email: string) {
  if (!isUniversityEmail(email)) throw new Error(`Use your @${UNIVERSITY_EMAIL_DOMAIN} email address.`);
  return normalizeEmail(email);
}

/**
 * The email of the account this browser is signed in as, or null when signed out.
 * Doesn't ask the backend. The login page uses it to offer "continue as" or "use a different account".
 */
export async function getSessionEmail() {
  const { data } = await getSupabase().auth.getSession();
  if (!data.session) return null;
  return data.session.user.email ?? "";
}

/** The session, checked by the backend (GET /auth/me). Also finishes a Google redirect. */
export async function checkSession(): Promise<SessionCheck> {
  const supabase = getSupabase();
  const { data } = await supabase.auth.getSession();
  if (!data.session) return { status: "signed-out" };

  try {
    return { status: "ready", user: await getMe() };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await supabase.auth.signOut({ scope: "local" });
      return { status: "signed-out" };
    }
    if (error instanceof ApiError && error.status === 403) {
      return { status: "wrong-domain", email: data.session.user.email ?? "" };
    }
    return { status: "error", message: errorMessage(error) };
  }
}

/** Calls `callback` when this tab or another one signs out. Returns the unsubscribe function. */
export function onSignedOut(callback: () => void) {
  const { data } = getSupabase().auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
      applyTheme("light");
      callback();
    }
  });
  return () => data.subscription.unsubscribe();
}

/** Sends the browser to Google, which comes back to the role's dashboard */
export async function signInWithGoogle(role: Role) {
  const { error } = await getSupabase().auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/${role}/dashboard`,
      // Any Google account can be picked. Non-university ones are refused by the Supabase sign-up
      // hook, and proxy.ts sends them to /{role}/wrong-account.
      queryParams: { prompt: "select_account" },
    },
  });
  if (error) throw error;
}

export async function signInWithEmail(email: string, password: string) {
  const address = requireUniversityEmail(email);
  const { error } = await getSupabase().auth.signInWithPassword({ email: address, password });
  if (error) throw error;
}

/** Creates an account. Returns true if Supabase wants the user to confirm their email first. */
export async function signUpWithEmail(role: Role, name: string, email: string, password: string) {
  const address = requireUniversityEmail(email);
  const { data, error } = await getSupabase().auth.signUp({
    email: address,
    password,
    options: {
      // The backend reads the name from here (routes/auth.py)
      data: { full_name: name.trim() },
      emailRedirectTo: `${window.location.origin}/${role}/dashboard`,
    },
  });
  if (error) throw error;
  return data.session === null;
}

/** Emails a link to /{role}/reset-password */
export async function sendPasswordReset(role: Role, email: string) {
  const address = requireUniversityEmail(email);
  const { error } = await getSupabase().auth.resetPasswordForEmail(address, {
    redirectTo: `${window.location.origin}/${role}/reset-password`,
  });
  if (error) throw error;
}

/** Sets a new password for the session the reset link signed in */
export async function updatePassword(password: string) {
  const { error } = await getSupabase().auth.updateUser({ password });
  if (error) throw error;
}

export async function signOut() {
  // "local" signs out this browser only, not the user's other devices
  const { error } = await getSupabase().auth.signOut({ scope: "local" });
  if (error) throw error;
  applyTheme("light");
}
