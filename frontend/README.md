# Vouch frontend

Next.js 16 + React 19 + Tailwind CSS v4 (via PostCSS). The UI is Apple-style frosted glass over an animated aurora background.

## Run it

```bash
cd frontend
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and fill in the Supabase keys first, and start the backend (`backend/README.md`). Pages under `(app)` need a signed-in user.

Open http://localhost:3000, pick a role, and sign in with Google.
- Professor dashboard: http://localhost:3000/professor/dashboard
- Student dashboard: http://localhost:3000/student/dashboard (in progress)

## Where things go

```
app/
  professor/(app)/      professor pages (sidebar layout)
  student/(app)/        student pages (sidebar layout)
components/
  auth/                 AuthGate (+ useCurrentUser), SignInForm, SignOutPanel, ResetPasswordForm
  layout/               AppShell, AuthLayout, Sidebar, TopBar, ...
  ui/                   Logo, Button, Card, StatCard, Menu, Toast, ...
  domain/               ConfirmationRow, CourseRow, ...
lib/                    types, nav config, moment types, formatting,
                        api.ts (backend client), auth.ts (sign-in/out), supabase.ts,
                        data/moments.ts (moments store, in the browser until the backend has endpoints)
public/brand/logo.png   app logo (use <Logo /> from components/ui/Logo.tsx)
tests/                  Vitest + React Testing Library tests (npm test)
```

Design rules (colors, components, layouts) are in the `vouch-ui` Claude skill at `.claude/skills/vouch-ui/`. Read `SKILL.md` there before building UI.

## Professor approval request

Open `/professor/request-approval`, or select **Request approval** on professor sign-in.
This public page does not require professor access. The provisional fields are full name,
institutional email, department, academic title, and reason; SCRUM-19 currently has no
detailed acceptance criteria. All fields are required. Text is trimmed, email is normalized
and restricted to `NEXT_PUBLIC_UNIVERSITY_EMAIL_DOMAIN`, and reason is limited to 1,000 characters.

The backend currently has no professor approval endpoint. Until backend's side provide one,
the form is visible with submission disabled. Set `NEXT_PUBLIC_PROFESSOR_APPROVAL_PATH` to
the agreed relative FastAPI path (beginning with `/`) and restart Next to enable submission.
`lib/professor-approval.ts` sends JSON through the existing `apiFetch` client:

```json
{
  "full_name": "Example Professor",
  "email": "professor@umass.edu",
  "department": "Computer Science",
  "title": "Assistant Professor",
  "reason": "I teach undergraduate courses and would like to vouch for my students."
}
```

The integration owner should confirm that payload and endpoint authentication before enabling it.
Any 2xx response means accepted; the response body is not required. HTTP 409 shows an existing
request message; other failures retain the entered values for retry. Sending an administrator
email, saving requests in the database, verifying identity, and granting professor access
belong to the backend. This form does not change the current login or authorization behavior.

## Before pushing

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```
