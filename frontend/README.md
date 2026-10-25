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

## Before pushing

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```
