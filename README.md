# Vouch

Vouch lets students keep track of the things they do in class, like presentations, discussions, office hours and tutoring, and get a professor to vouch for them. We call each of these a moment. A student adds a moment and sends it to a professor, the professor confirms or declines it and can leave a comment on it too, and once it's confirmed it goes on the student's profile, which they can share with a link.

You need a UMass account to sign in, and professors also have to get approved by an admin before they can vouch for anyone.

The live app is at https://vouch-nine-chi.vercel.app

## Running it locally

You'll need Node 22+ and Python 3, and the commands below are the same on Windows, Mac and Linux. First clone the repo:

```bash
git clone https://github.com/themehulpatwari/vouch.git
cd vouch
```

Then run these two. `npm install` only installs the tool that runs both servers together, and `npm run setup` does everything else, so it makes the Python venv, installs the backend and frontend packages and creates your env files.

```bash
npm install
npm run setup
```

Before you start the app you have to fill in `backend/.env` and `frontend/.env.local` (the next section goes over what goes in them). Once that's done, run

```bash
npm run dev
```

and the backend comes up on http://127.0.0.1:8000 and the frontend on http://localhost:3000. Open the frontend, pick student or professor and sign in. Ctrl+C stops both servers, and `npm test` runs all the tests.

If signing in doesn't send you back to the app, it's most likely the redirect URL. Add `http://localhost:3000/**` in Supabase under Authentication → URL Configuration → Redirect URLs and try again.

## Environment variables

Setup copies the env files from the `.env.example` files, so most of the values are already there and you mainly need to add the Supabase URL and keys. You can get those from Supabase under Project Settings → API, and if you don't have access to our project, email mpatwari@umass.edu.

The backend won't start without these four in `backend/.env`:

```
SUPABASE_URL=<project URL>
SUPABASE_KEY=<publishable (anon) key>
SUPABASE_SECRET_KEY=<secret key>
UNIVERSITY_EMAIL_DOMAIN=umass.edu
```

And `frontend/.env.local` should look like this:

```
NEXT_PUBLIC_SUPABASE_URL=<project URL>
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable (anon) key>
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
NEXT_PUBLIC_UNIVERSITY_EMAIL_DOMAIN=umass.edu
NEXT_PUBLIC_PROFESSOR_APPROVAL_PATH=/approvals
NEXT_PUBLIC_PROFESSOR_VERIFICATION_PATH=/approvals/status
```

Don't leave out `NEXT_PUBLIC_PROFESSOR_APPROVAL_PATH`, because professors can't request access without it.

Everything else in `backend/.env.example` is optional. The Gmail ones are only for emails, so if `GMAIL_SENDER` or `GMAIL_APP_PASSWORD` is empty the app still works fine, it just won't send any. The example file already has our sender address in it but not the password, so emails are off until you add one.

## Setting up your own Supabase

You only need this if you want to run Vouch without our Supabase project.

Make a new project on https://supabase.com and put its URL and keys in your env files. Then open the SQL Editor, paste in `backend/supabase/schema.sql` and run it, and that sets up the whole database.

Non-UMass emails get blocked by a hook, so under Authentication → Hooks add a "Before User Created" hook that uses `public.restrict_signup_to_umass`. If you're at a different school, change `umass.edu` in `schema.sql` before you run it, and in both of the email domain env vars too.

Right now the only way to sign in is with Google, so you need to set it up. Go to the Google Cloud Console under APIs & Services → Credentials and create an OAuth client ID of type "Web application", with `https://<your-project-ref>.supabase.co/auth/v1/callback` as the redirect URI. After that, turn on Google in Supabase under Authentication → Sign In / Providers and paste in the client ID and secret. Email and password sign-in is still in the code but turned off, and if you want it back you can set `EMAIL_SIGN_IN` to `true` in `frontend/components/auth/SignInForm.tsx` and turn on the Email provider in Supabase.

Under Authentication → URL Configuration, set the Site URL to `http://localhost:3000` and add `http://localhost:3000/**` to the redirect URLs.

Now run the app like above and sign in once, so your profile exists, and then make yourself an admin from the SQL Editor:

```sql
update public.profiles set is_admin = true where email = 'you@umass.edu';
```

After that you can approve professors at http://localhost:3000/admin.

For emails, make a Gmail account, turn on 2-Step Verification and create an app password. The address emails get sent from isn't hardcoded anywhere, it only comes from `GMAIL_SENDER`, so open `backend/.env` and swap our `vouch.notifications@gmail.com` for your own address, then put the app password in `GMAIL_APP_PASSWORD`.
### Deploying

We deploy on Vercel. `frontend/` and `backend/` get deployed separately but with the same env vars, plus a few that point them at each other: `NEXT_PUBLIC_API_URL` is the backend URL, and `CORS_ORIGINS` and `APP_BASE_URL` are the frontend URL. You also have to add the frontend URL with `/**` at the end to the Supabase redirect URLs.

## How it works

The frontend in `frontend/` is a Next.js app, and that's where sign-in happens through Supabase. Every request it makes to the FastAPI backend in `backend/` carries the user's Supabase token, and the backend checks that token before doing anything.

The database is Supabase (Postgres), and only the backend talks to it. The full schema is in `backend/supabase/schema.sql`, and `backend/supabase/migrations/` has every change we made to it along the way. Emails, like the one a student gets when a professor confirms their moment, go out through Gmail.

The API docs are in `backend/docs/`, and while the backend is running you can also try the endpoints out at http://127.0.0.1:8000/docs.
