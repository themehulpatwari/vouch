# Vouch frontend

Next.js 16 + React 19 + Tailwind CSS v4 (via PostCSS). The UI is Apple-style frosted glass over an animated aurora background.

## Run it

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000 and pick a role.
- Professor dashboard: http://localhost:3000/professor/dashboard
- Student dashboard: http://localhost:3000/student/dashboard (in progress)

## Where things go

```
app/
  professor/(app)/      professor pages (sidebar layout)
  student/(app)/        student pages (sidebar layout)
components/
  layout/               AppShell, Sidebar, TopBar, ...
  ui/                   Logo, Button, Card, StatCard, Menu, Toast, ...
  domain/               ConfirmationRow, CourseRow, ...
lib/                    types, nav config, moment types, formatting, mock data
public/brand/logo.png   app logo (use <Logo /> from components/ui/Logo.tsx)
```

Design rules (colors, components, layouts) are in the `vouch-ui` Claude skill at `.claude/skills/vouch-ui/`. Read `SKILL.md` there before building UI.

## Before pushing

```bash
npm run lint
npx tsc --noEmit
npm run build
```
