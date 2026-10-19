---
name: vouch-ui
description: Vouch frontend design system — tokens, role theming (student = green, professor = purple), shared layout and components for the login pages and the student/professor dashboards. Use whenever building or changing ANY UI in the Vouch frontend (pages, components, styles, Tailwind classes, icons, layout), so the student and professor dashboards stay visually identical apart from their accent color.
---

# Vouch UI

Vouch has two roles that share **one** design system. The student and professor apps differ only in their accent color and their content. If you are about to build something that looks different between roles for any reason other than the accent, stop and use the shared component instead.

Visual source of truth: `references/mockup.png` (student login, student dashboard, professor login, professor dashboard). Read it before building a new page.

## Stack (assumed — update this section if it changes)

- Next.js (App Router) + TypeScript, dev server on `localhost:3000` (backend FastAPI CORS already allows it)
- Tailwind CSS v4, with tokens defined as CSS variables in `app/globals.css` (copy from `references/tokens.css`)
- Icons: `lucide-react` only, outline style, `strokeWidth={1.75}`
- Font: Inter via `next/font/google`
- Utility: `cn()` helper (`clsx` + `tailwind-merge`) in `lib/cn.ts`

## The 6 rules

1. **Never hardcode colors.** No hex values and no raw Tailwind palette classes (`bg-green-600`, `text-purple-500`). Use the token classes only: `bg-accent`, `text-muted`, `bg-tile-blue-soft`, etc. See `references/tokens.css`.
2. **Role = one attribute.** Each role's layout sets `data-role="student"` or `data-role="professor"` on its root element. That swaps `--accent*` and `--page-bg`. Components never check the role to pick colors. They just use `accent`.
3. **Shared components live in `components/`, role pages live in `app/student/...` and `app/professor/...`.** Don't copy a component into a role folder to tweak it. Add a prop to the shared one.
4. **Semantic colors don't follow the role.** Confirmed/confirm actions are always `success` green, and pending is always `warning` amber, even on the purple professor dashboard (see the green **Confirm** buttons in the mockup).
5. **Moment types have fixed icon and color pairs** (table below). The same moment must look identical on both dashboards.
6. **Match the mockup's density.** It uses white cards on a faintly tinted page, 1px borders, almost no shadow, 14px body text, and generous whitespace. Don't add gradients, heavy shadows, or extra colors.

## Role theming

| | Student | Professor |
|---|---|---|
| `--accent` (buttons, links, active nav text) | green `#3D8B5C` | purple `#5B4FB8` |
| `--accent-soft` (active nav pill, light chips) | `#E7F3EC` | `#EEECFA` |
| `--page-bg` (app background, auth left panel) | `#F3F8F5` | `#F5F4FB` |
| Avatar fallback | accent bg, white initial | accent bg, white initial |
| Sign-in copy | "Use your school account to get started." | "Use your institutional account to continue." |

## Moment type → icon + tile color

| Moment type | Lucide icon | Tile token |
|---|---|---|
| Presentation / document / project | `FileText` | `blue` |
| Discussion / office hours | `MessageSquare` | `amber` |
| Grade / assessment | `FileCheck2` | `green` |
| Meeting / teamwork / sprint | `Users` | `purple` |
| Homework help / tutoring | `UsersRound` | `amber` |
| Course (in course lists) | `BookOpen`, `BookA`, `FilePenLine` (rotate) | `green`, `blue`, `purple` |

Keep this mapping in one place in code: `lib/moment-types.ts` exports `MOMENT_TYPES` and both dashboards import it.

## Stat card icon colors (dashboards)

- Student: Courses `BookOpen`/green · Moments `FileText`/blue · Pending `Clock`/amber · Confirmed `CircleCheck`/green
- Professor: Students `Users`/blue · Pending `Clock`/amber · Confirmed `Check`/green · Requests `FileText`/purple

## Component inventory

Build these once, in `components/`, before building either dashboard. Specs are in `references/components.md`.

```
components/
  layout/   AppShell, Sidebar, NavItem, TopBar, AuthLayout
  ui/       Button, Input, PasswordInput, GoogleButton, Divider,
            Card, SectionCard, StatCard, IconTile, StatusBadge,
            ListRow, Avatar, AvatarStack, SearchInput, NotificationBell
  domain/   MomentRow, CourseRow, ConfirmationRow
lib/
  cn.ts, moment-types.ts, nav.ts (studentNav, professorNav)
```

Page layouts (login and dashboards, with grid sizes) are in `references/pages.md`.

## Workflow when building UI

1. Look at `references/mockup.png` for the screen you're building.
2. Check whether a component already exists in `components/`. Reuse it or extend it with a prop.
3. Use only token classes. If you need a color that doesn't exist, add it as a token in `globals.css` **and** in `references/tokens.css`. Don't add one-off values.
4. Check the screen under both `data-role` values. Anything shared should look correct in both green and purple.
5. If you add or change a shared component, update `references/components.md` so the other dashboard's developer (and their Claude) finds it.

## Don'ts

- Don't use `if (role === "professor") className="bg-purple-..."`. Use `data-role` + `accent` instead.
- Don't use emoji as icons. The only exception is the 👋 in the student welcome heading.
- Don't use filled or duotone icons, or icon packs other than lucide.
- Don't use shadows heavier than `shadow-card`, or border radius other than the token scale.
- Don't use a centered narrow layout for dashboards. They're full width with a fixed sidebar.
