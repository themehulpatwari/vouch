# Vouch

Vouch is a way for students to keep track of things they did in class (presentations, discussions, office hours, tutoring) and get a professor to vouch for them. We call each one a moment. A student adds a moment and sends it to a professor, and the professor confirms or declines it and can leave a comment. Confirmed moments go on the student's profile, which they can share with a link.

You need a UMass account to sign in. Professors also have to be approved by an admin before they can vouch for anyone.

Live app: https://vouch-nine-chi.vercel.app

## Running it locally

You'll need Node 22+ and Python 3.

1. Clone the repo:
   ```bash
   git clone https://github.com/themehulpatwari/vouch.git
   cd vouch
   ```
2. Install the root packages (this is just the tool that runs both servers together):
   ```bash
   npm install
   ```
3. Run setup. It makes the Python venv, installs the backend and frontend packages, and creates your env files:
   ```bash
   npm run setup
   ```
4. Fill in `backend/.env` and `frontend/.env.local`. See [Environment variables](#environment-variables) for what goes in them.
5. Start it:
   ```bash
   npm run dev
   ```
   Backend is on http://127.0.0.1:8000, frontend is on http://localhost:3000. Ctrl+C stops both.
6. Go to http://localhost:3000, pick student or professor, and sign in.

Run the tests with `npm test`.

If signing in doesn't send you back to the app, add `http://localhost:3000/**` under Supabase → Authentication → URL Configuration → Redirect URLs.

## Environment variables

You can find the Supabase values in Supabase → Project Settings → API. Email the person below if you don't have access.
Email: mpatwari@umass.edu

`backend/.env` (the backend won't start without these):

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_KEY` | Publishable (anon) key |
| `SUPABASE_SECRET_KEY` | Secret key |
| `UNIVERSITY_EMAIL_DOMAIN` | `umass.edu` |

`frontend/.env.local`:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable (anon) key |
| `NEXT_PUBLIC_API_URL` | `http://127.0.0.1:8000` |
| `NEXT_PUBLIC_UNIVERSITY_EMAIL_DOMAIN` | `umass.edu` |
| `NEXT_PUBLIC_PROFESSOR_APPROVAL_PATH` | `/approvals` (professors can't request access without it) |
| `NEXT_PUBLIC_PROFESSOR_VERIFICATION_PATH` | `/approvals/status` |

The rest of `backend/.env.example` is optional. If you leave `GMAIL_SENDER` and `GMAIL_APP_PASSWORD` empty, the app still works, it just doesn't send emails.

## Setting up your own Supabase

If you want to run Vouch without our Supabase project:

1. Make a new project on https://supabase.com and put its URL and keys in your env files.
2. Open the SQL Editor, paste in `backend/supabase/schema.sql` and run it. That sets up the whole database.
3. Under Authentication → Hooks, add a "Before User Created" hook that uses `public.restrict_signup_to_umass`. This is what blocks non-UMass emails. If you're at a different school, change `umass.edu` in `schema.sql` before running it, and in both email domain env vars.
4. For Google sign-in, create an OAuth client ID (type "Web application") in the Google Cloud Console under APIs & Services → Credentials, with `https://<your-project-ref>.supabase.co/auth/v1/callback` as the redirect URI. Then turn on Google under Supabase → Authentication → Sign In / Providers and paste in the client ID and secret. You can skip this and just use email and password.
5. Under Authentication → URL Configuration, set the Site URL to `http://localhost:3000` and add `http://localhost:3000/**` to the redirect URLs.
6. Run the app (see above) and sign in once. Then make yourself an admin in the SQL Editor:
   ```sql
   update public.profiles set is_admin = true where email = 'you@umass.edu';
   ```
   Now you can approve professors at http://localhost:3000/admin.
7. If you want emails, make a Gmail account, turn on 2-Step Verification, create an app password, and put the address and password in `GMAIL_SENDER` and `GMAIL_APP_PASSWORD`.

To deploy (we use Vercel), deploy `frontend/` and `backend/` separately with the same env vars. Set `NEXT_PUBLIC_API_URL` to the backend URL, set `CORS_ORIGINS` and `APP_BASE_URL` to the frontend URL, and add the frontend URL with `/**` to the Supabase redirect URLs.

## How it works

- `frontend/` is a Next.js app. Sign-in happens here through Supabase.
- `backend/` is a FastAPI server. The frontend sends the user's Supabase token with every request, and the backend checks it.
- The database is Supabase (Postgres), and only the backend talks to it. `backend/supabase/schema.sql` is the full schema, and `backend/supabase/migrations/` has every change we made along the way.
- Emails go out through Gmail, for example when a professor confirms a moment.

The API is documented in `backend/docs/`, and you can try it at http://127.0.0.1:8000/docs while the backend is running.

