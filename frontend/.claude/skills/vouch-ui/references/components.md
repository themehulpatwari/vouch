# Vouch component specs

All sizes are in px, and every color is a token class (see `tokens.css`). Every component accepts `className` and merges it with `cn()`.

## Typography scale

| Use | Classes |
|---|---|
| Wordmark "Vouch" | `text-[22px] font-extrabold tracking-tight text-fg` |
| Auth hero headline | `text-[40px] leading-[1.1] font-bold tracking-tight text-fg` |
| Auth hero subtext | `text-base text-muted max-w-sm` |
| Page title (Welcome…) | `text-2xl font-semibold text-fg` |
| Page subtitle | `text-sm text-muted` |
| Card / section title | `text-base font-semibold text-fg` |
| Stat number | `text-2xl font-bold text-fg` |
| Stat label | `text-sm font-medium text-fg` |
| Stat sublabel | `text-xs text-muted` |
| Row title | `text-sm font-semibold text-fg` |
| Row meta (`CS 320 • Oct 7, 2026`) | `text-xs text-muted` (separator is ` • `) |
| Link ("View all", "Add Course") | `text-sm font-medium text-accent hover:underline` |

Dates are written as `Oct 7, 2026` and terms as `Fall 2026`.

---

## Layout

### AppShell
`flex min-h-screen bg-page`. Fixed `Sidebar` on the left, and a `main` with `flex-1 px-8 py-6` on the right. Takes `role: "student" | "professor"` and sets `data-role` on its root. Every authenticated page renders inside it via `app/student/layout.tsx` / `app/professor/layout.tsx`.

### Sidebar
- `w-[220px] shrink-0 flex flex-col px-4 py-6`, same background as the page (no border, not white)
- Wordmark at top (`mb-8 px-3`)
- Nav list `flex flex-col gap-1`, with **Settings** pinned at the bottom (`mt-auto`)
- Items come from `lib/nav.ts`:
  - Student: Dashboard `LayoutDashboard`/`House`, Courses `BookOpen`, Moments `FileText`, Vouchers `FileText`, Briefs `FileText`, Requests `FileText`
  - Professor: Dashboard, My Students `Users`, Courses `BookOpen`, Pending Confirmations `Clock`, Confirmed Moments `CircleCheck`, Recommendation Requests `FileText`

### NavItem
`flex items-center gap-3 h-9 px-3 rounded-control text-sm text-fg-secondary hover:bg-accent-soft/60`. Active: `bg-accent-soft text-accent font-medium`. Icon 18px. Labels can wrap to two lines (e.g. "Recommendation Requests").

### TopBar
`flex items-start justify-between mb-6`.
- Left: page title + subtitle.
- Right (`flex items-center gap-4`):
  - Student: primary `Button` with `Plus` icon ("Log a Moment") and `Avatar`.
  - Professor: `SearchInput` (`w-[300px]`, placeholder "Search students, courses, or moments..."), `NotificationBell`, and `Avatar`.

### AuthLayout
Full-viewport `bg-page` split screen inside a rounded container.
- Left column (`flex-1 p-12`): wordmark, hero headline, subtext, and an illustration anchored bottom-left. The illustration is line art in the accent color, with soft circular icon bubbles (document, grad cap / star, checkbox).
- Right column: white panel `bg-surface rounded-panel p-10 w-[440px]`, vertically centered, holding the form.
- Props: `role`, `headline`, `subtext`, `children`.

---

## UI primitives

### Button
Height 40 (`h-10`), and `h-11` in auth forms. `px-4 rounded-control text-sm font-medium inline-flex items-center gap-2`. Icon 16px.
- `primary`: `bg-accent text-accent-fg hover:bg-accent-hover`
- `success`: `bg-success text-white hover:bg-success-hover`. Use it for **Confirm** on both roles. Compact size `h-8 px-3`.
- `outline`: `bg-surface border border-border text-fg hover:bg-surface-hover`
- `ghost`: `text-muted hover:bg-surface-hover`. Use it for the `MoreHorizontal` row menu, square `size-8`.
- Full-width in auth forms (`w-full`).

### Input / PasswordInput
`h-11 w-full rounded-control border border-border bg-surface px-3 text-sm placeholder:text-subtle focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent`. Label above it: `text-sm font-medium text-fg mb-1.5`. PasswordInput adds an `Eye`/`EyeOff` toggle button inside on the right (`text-muted`).

### GoogleButton
`outline` Button, full width, `h-11`, with the multicolor Google "G" SVG (the only non-lucide icon allowed) and "Sign in with Google".

### Divider
A horizontal rule with centered "or": `flex items-center gap-3 text-xs text-subtle` with `h-px flex-1 bg-border` on each side.

### Card
`bg-surface border border-border rounded-card shadow-card`.

### SectionCard
A Card with `p-5`. Header `flex items-center justify-between mb-4` holds the title and an optional action link ("View all" / "Add Course"). The body is a `flex flex-col gap-2` list of rows.

### StatCard
A Card with `p-5 flex items-center gap-4`: an `IconTile` (size `lg`), then a stack of number, label, and sublabel. Dashboards always show **4** in a row.

### IconTile
A rounded square with an icon centered. `color: "blue" | "green" | "amber" | "purple"` maps to `bg-tile-{c}-soft text-tile-{c}`.
- `md` (list rows): `size-9 rounded-control`, icon 18
- `lg` (stat cards, course rows): `size-11 rounded-row`, icon 22

### StatusBadge
`inline-flex h-6 items-center rounded-control px-2.5 text-xs font-medium`.
- `confirmed`: `bg-success-soft text-success`, label "Confirmed"
- `pending`: `bg-warning-soft text-warning`, label "Pending"
- (future) `rejected`: `bg-danger-soft text-danger`

### ListRow
The base for all rows: `flex items-center gap-3 rounded-row border border-border px-3 py-2.5 hover:bg-surface-hover`. Slots are `leading` (IconTile), a title + meta stack (`flex-1 min-w-0`, truncate), and `trailing`.

### Avatar / AvatarStack
Avatar is a circle (`size-8` in TopBar, `size-6` in stacks) with an image or the initial on `bg-accent text-accent-fg text-sm font-semibold`. AvatarStack overlaps with `-space-x-2` and adds `ring-2 ring-surface`.

### SearchInput
Input `h-10` with a `Search` icon inside on the left (`pl-9`), and `bg-surface`.

### NotificationBell
A ghost icon button with `Bell` at 20px. If there are unread items, it shows a `size-2 rounded-full bg-danger` dot at the top right.

---

## Domain rows

### MomentRow (student "Recent Moments")
ListRow with leading `IconTile` from `MOMENT_TYPES[type]`, title, meta `{courseCode} • {date}`, and trailing `StatusBadge`.

### ConfirmationRow (professor "Pending Confirmations")
ListRow with leading IconTile, title, and two meta lines: `{studentName} • {courseCode}` and `{date}`. The trailing slot has a `success` Button "Confirm" (compact) and a ghost `MoreHorizontal` menu.

### CourseRow (both "My Courses" / "Your Courses")
ListRow with `py-3` and leading IconTile `lg`. The text stack is code (`font-semibold`), name (`text-xs text-fg-secondary`), and term (`text-xs text-muted`).
- Student trailing: `{n} moments` (`text-xs text-muted`) above an AvatarStack, plus a `ChevronRight`.
- Professor trailing: `{n} students` / `{n} moments` stacked (`text-xs text-muted`, right-aligned).
