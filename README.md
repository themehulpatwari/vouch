# vouch

Next.js frontend (`frontend/`) + FastAPI backend (`backend/`). Supabase handles Google sign-in.

## Run both locally

Needs Node 22+ and Python 3.

```bash
npm install      # once: installs the tool that runs both servers
npm run setup    # once: Python venv + packages, frontend packages, env files
npm run dev      # backend on http://127.0.0.1:8000 + frontend on http://localhost:3000
npm test         # backend (pytest) + frontend (Vitest) tests
```

`npm run dev` shows both servers' output, tagged `[api]` and `[web]`. Ctrl+C stops both. If port 3000 is taken, Next picks 3001 (the backend allows both).

Before signing in, put the Supabase keys in `backend/.env` and `frontend/.env.local`, and add `http://localhost:3000/**` and `http://localhost:3001/**` under Supabase → Authentication → URL Configuration → Redirect URLs.

## How they talk

1. The login page (`/student/login`, `/professor/login`) signs in with Google through Supabase, in the browser.
2. Every page under `(app)` is wrapped in `AuthGate`, which calls the backend's `GET /auth/me` with the Supabase access token. The backend checks the token with Supabase and that the email is on `UNIVERSITY_EMAIL_DOMAIN`.
3. Other calls go through `apiFetch()` in `frontend/lib/api.ts`, which adds the token. Backend endpoints get the user with `Depends(get_current_user)`; see `backend/docs/auth.md`.

There is no mock data. The signed-in user is real. Moments and vouch requests are saved in the browser (`frontend/lib/data/moments.ts`) until the backend has endpoints for them, and courses show an empty state for now.
