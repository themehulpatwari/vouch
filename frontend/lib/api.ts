// Client for the FastAPI backend (backend/). Each endpoint's request/response is in backend/docs/.

import { getAccessToken } from "@/lib/supabase";
import type { CurrentUser } from "@/lib/types";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** fetch() against the backend, with the signed-in user's token. Throws ApiError on a non-2xx. */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = await getAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  // FormData (file uploads) needs the browser to set Content-Type itself, with the boundary
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    // Network failure or CORS rejection: the server never answered
    throw new ApiError(0, "Can't reach the Vouch server.");
  }

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, detailMessage(body?.detail) ?? res.statusText);
  }
  return body as T;
}

/**
 * FastAPI puts the reason in `detail`: a string from HTTPException, or for a request that
 * fails validation (422), a list like [{ loc: ["body", "graduationDate"], msg: "..." }].
 */
function detailMessage(detail: unknown): string | null {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length) {
    const field = detail[0]?.loc?.at(-1);
    return typeof field === "string"
      ? `Check the ${field.replace(/([A-Z])/g, " $1").toLowerCase()} field and try again.`
      : "Check the form and try again.";
  }
  return null;
}

type MeResponse = {
  user: { id: string; email: string; name: string; avatar_url: string | null };
};

/** GET /auth/me: the signed-in university user */
export async function getMe(): Promise<CurrentUser> {
  const { user } = await apiFetch<MeResponse>("/auth/me");
  return { id: user.id, email: user.email, name: user.name, avatarUrl: user.avatar_url ?? undefined };
}
