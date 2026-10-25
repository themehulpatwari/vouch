import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** False until real keys replace the `<...>` placeholders from .env.example */
const SUPABASE_CONFIGURED =
  SUPABASE_URL !== "" && SUPABASE_KEY !== "" && !SUPABASE_URL.includes("<") && !SUPABASE_KEY.includes("<");

let client: SupabaseClient | undefined;

/**
 * The browser Supabase client. It holds the session (in localStorage) and refreshes it.
 * Created on first use, not at import, so prerendering pages that import it doesn't need the keys.
 */
export function getSupabase() {
  if (!SUPABASE_CONFIGURED) {
    throw new Error("Supabase keys are missing. Copy frontend/.env.example to frontend/.env.local and fill it in.");
  }
  client ??= createClient(SUPABASE_URL, SUPABASE_KEY);
  return client;
}

/** The signed-in user's access token for the backend, or null when signed out */
export async function getAccessToken() {
  const { data } = await getSupabase().auth.getSession();
  return data.session?.access_token ?? null;
}

/** Only accounts on this domain can use the backend (it checks too) */
export const UNIVERSITY_EMAIL_DOMAIN = process.env.NEXT_PUBLIC_UNIVERSITY_EMAIL_DOMAIN ?? "umass.edu";
