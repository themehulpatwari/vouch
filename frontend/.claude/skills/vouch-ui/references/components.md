# Vouch component specs

All sizes are in px, and every color is a token class (see `tokens.css`). Every component accepts `className` and merges it with `cn()`. The code in `components/` is authoritative; this file is the map.

## Typography scale

| Use | Classes |
|---|---|
| Wordmark "Vouch" | `text-[22px] font-extrabold tracking-tight text-fg` (inside `<Logo />`) |
| Landing / auth headline | `text-[40px] leading-tight font-semibold tracking-tight text-fg` |
| Page title (Welcome…) | `text-[28px] leading-tight font-semibold tracking-tight`; the name gets `bg-linear-to-r from-accent to-tile-blue bg-clip-text text-transparent` |
| Page subtitle | `text-sm text-muted` |
| Section title | `text-[15px] font-semibold tracking-tight text-fg` |
| Stat number | `text-[26px] font-semibold tracking-tight tabular-nums` |
| Stat label / sublabel | `text-sm font-medium text-fg` / `text-xs text-muted` |
| Row title | `text-sm font-semibold text-fg` |
| Row meta (`CS 320 • Oct 7, 2026`) | `text-xs text-muted` (separator is ` • `) |
| Counts in rows | number `font-semibold text-fg`, noun `text-muted` ("**12** students") |

Dates are written as `Oct 7, 2026` (`formatDate`) and terms as `Fall 2026`.

---

## Layout

### AppShell
`<AppShell role>` is a `relative isolate flex min-h-screen` root with `data-role`, containing `<AuroraBackground />`, the `Sidebar`, and `main` (`flex-1 px-4 py-6 md:py-7 md:pr-8 md:pl-4`). Every authenticated page renders inside it via `app/<role>/(app)/layout.tsx`. It has no background of its own; the aurora is the background.

### AuroraBackground
A fixed `-z-10` layer: the `.aurora` class in `globals.css` holding three `.aurora-blob` radial gradients colored by `--aurora-1..3`, drifting slowly, with a grain overlay. Motion stops under `prefers-reduced-motion`. Pages outside AppShell (landing, login) render it themselves inside a `relative isolate` container with a `data-role`.

### Sidebar (client)
- A floating glass panel: `aside.sticky.top-0.h-screen.p-3` (244px wide, an 84px icon rail below `md`) wrapping `glass rounded-panel shadow-glass px-3 py-5`.
- `<Logo />` at the top (switches to `markOnly` on the rail), the nav list, then Settings at the bottom above a `border-glass-border` divider.
- Items come from `NAV[role]` in `lib/nav.ts`.

### NavItem (client)
`min-h-10 rounded-row px-3 py-2 text-sm`, with `ease-smooth` transitions.
- Active: `bg-glass-strong shadow-glass font-semibold`, with the icon in `text-accent` and `strokeWidth 2`.
- Inactive: `text-fg-secondary hover:bg-glass-subtle`. The icon scales to 110% on hover.
- Labels are `sr-only` on the rail.

### TopBar
`mb-7 flex justify-between`. The title block animates in with `animate-rise`. The `actions` container must **not** animate, because its children are glass.
- Professor actions: `SearchInput shortcut` (360px), `NotificationBell`, `Avatar`.
- Student actions: primary `Button` "Log a Moment" (`Plus`), `Avatar`.

### PlaceholderPage
`<PlaceholderPage title subtitle />` is a TopBar plus a "Coming soon" EmptyState in an animated Card. Every sidebar route gets one until it's built.

### AuthLayout
`<AuthLayout role>{panel}</AuthLayout>`. Sets `data-role` and the aurora itself. Left: `<Logo />` plus the role's headline, subtext, and vivid IconTile "bubbles" (copy is inside AuthLayout). The panel content starts with `<AuthPanelHeader title helper />`. Right: glass panel `glass rounded-panel shadow-glass p-10 max-w-[440px]` (animated on the panel itself). A "Choose a different role" link goes back to `/`. Future inputs use `glass-strong rounded-control`.

### GoogleButton / SignInForm
`GoogleButton` (ui) is the outline `lg` full-width button with Google's G (`public/brand/google-g.svg`, a file so no brand hex lands in components) and a `pending` state. `SignInForm role` (auth) is the whole login panel: Google, email + password, sign-up, and forgot password, all through `lib/auth.ts`. It skips the login page if already signed in.

### Input / Select / Textarea / PasswordInput / Divider / FormMessage
Form fields take a `label` and optional `hint`, and use `glass-strong rounded-control`. `PasswordInput` adds a show/hide toggle. `Divider label="or"` is a hairline with a word. `FormMessage tone="error" | "info"` is the result line under a form.

### AuthGate / useCurrentUser
`AppShell` wraps its content in `AuthGate`, so every `(app)` page can call `useCurrentUser()` (client components only) for `{ id, email, name, avatarUrl }`. Signing out is a link to `/{role}/logout` (the Sidebar's Sign out entry), whose page does the sign-out.

---

## UI primitives

### ProfessorApprovalForm (client, auth)
`components/auth/ProfessorApprovalForm.tsx` collects full name, institutional email, department,
academic title, and reason for professor access. Used inside the professor `AuthLayout` at
`/professor/request-approval`, linked from professor sign-in. Reuses Input, Textarea, Button,
FormMessage, and IconTile. Includes field validation, first-error focus, pending/error states,
and a success receipt only after the backend accepts the request. Submission stays disabled
until `NEXT_PUBLIC_PROFESSOR_APPROVAL_PATH` is configured; no local approval or role changes.

### Logo
`<Logo size? markOnly? href? />` renders `public/brand/logo.png` through `next/image` (eager, corners clipped with `rounded-[22%]`) next to the wordmark. `href={null}` renders it without a link. This is the only place the logo file is imported.

### Card
`glass rounded-card shadow-glass`. To animate it in, add `animate-rise` **to the Card itself**.

### SectionCard
`<SectionCard title action? style? />`: `glass rounded-card p-5 shadow-glass`, with a header row holding the title and an optional `<ViewAllLink />`. Body rows go in a `flex flex-col gap-2` (or `-mb-2` for ConfirmationRows).

### ViewAllLink
`<ViewAllLink href label? />` is a `rounded-full h-8 px-3 text-[13px] text-accent` pill with an `ArrowRight` that nudges right on hover, and `hover:bg-glass-strong`.

### StatCard
`<StatCard icon color value label sublabel className? style? />` is a Card with `p-5`, a vivid `IconTile` (lg), and a stacked number + label + sublabel. It lifts on hover (`-translate-y-0.5 shadow-glass-hover`). The number re-pops (`animate-pop`, keyed by value) whenever it changes. Dashboards show 4 in a row.

### IconTile
`<IconTile icon color size? variant? />` with `color: blue | green | amber | purple`, and a `ring-1 ring-white/60 ring-inset` glass edge.
- `soft` (default): `bg-tile-{c}-soft text-tile-{c}`. Use it for list rows and empty states.
- `vivid`: `bg-linear-to-br from-tile-{c}/75 to-tile-{c}`, white glyph, and `shadow-[0_8px_20px_-8px_var(--tile-{c})]` glow. Use it for stat cards.
- Sizes: `md` is `size-9 rounded-control` with an 18px icon; `lg` is `size-11 rounded-row` with a 22px icon.

### Button
`<Button variant size />` or `buttonStyles({ variant, size })` for links. Every button gets `ease-smooth` transitions and `active:scale-[0.96]`.
- `primary`: an accent gradient + inner highlight + accent glow, `hover:brightness-110`
- `success`: the same in success green. Use it for **Confirm** on both roles, with `size="sm"`.
- `outline`: `glass-strong shadow-glass`
- `ghost`: `text-muted hover:bg-glass-strong`. Use it for icon buttons (`size="icon"`).
- Sizes: `sm` h-8, `md` h-10, `lg` h-11 (`rounded-row`), `icon` size-8

### ListRow
The base for all rows: `rounded-row border border-glass-border bg-glass-subtle px-3 py-2.5`. On hover it lifts (`-translate-y-px bg-glass-strong shadow-glass`). Slots are `leading`, `title`, `meta` (string or array of lines), and `trailing`. With `href`, the whole row becomes a link: the title is a Link whose `::after` covers the row, and `trailing` sits above it (`relative z-10`), so buttons and menus there keep their own clicks while a badge lets clicks through. The row shows the focus ring when the link has keyboard focus.

### StatusBadge
`rounded-full h-6 px-2.5 text-xs` pill with a leading dot and an inset white ring.
- `confirmed`: `bg-success-soft text-success`
- `pending`: `bg-warning-soft text-warning`

### Avatar
A circle (`size-10` in TopBar, `size-6` small) with an accent gradient, a white initial, an accent glow, and a `ring-2 ring-white/80`. Pass `src` for a real photo.

### AvatarStack
`<AvatarStack people max? />` (same file as Avatar) overlaps small Avatars with `-space-x-2`. Anyone past `max` (default 3) collapses into a `+N` glass bubble. Used for the professors on a student's course.

### SearchInput (client)
A `glass-strong rounded-full h-10` input with a `Search` icon (`z-10`, turns accent on focus). With `shortcut`, it shows a `⌘K` hint and focuses on ⌘K / Ctrl+K. Only one per page.

### NotificationBell
A `glass-strong rounded-full size-10` button. The bell tilts on hover. With `hasUnread`, it shows a red dot with a ping ring.

### Menu (client)
`<Menu label items />` is a ghost "…" trigger with a dropdown (`bg-surface/90 backdrop-blur-2xl rounded-row shadow-overlay animate-menu-in`, right-aligned). `items` are `{ label, icon?, href? | onSelect?, tone?: "danger" }`. It closes on outside click, Escape, or Tab; arrow keys move focus; focus returns to the trigger.

### Toast (client)
`<Toast message action? onDismiss duration? />` is a dark glass pill (`bg-fg/85 backdrop-blur-xl rounded-full`) at the bottom center that pops in with `animate-toast-in` and dismisses itself after 5s. Render it conditionally with a fresh `key` per message. Pair every reversible action with **Undo** instead of an "are you sure?" dialog.

### EmptyState
`<EmptyState icon color title description? action? />` is a centered soft tile plus text. Use it for "all caught up", "no search results", and placeholders.

---

## Domain rows

### ConfirmationRow (client, professor "Pending Confirmations")
A ListRow linking to the moment's page, with a soft IconTile, the title, and two meta lines (`{studentName} • {courseCode}` and the date). The trailing slot has a `CommentCount`, a `success` "Confirm" button (sm), and a `Menu` (Decline).
- Props: `item`, `onConfirm`, `onDecline`, `href` (the moment's page), `commentCount?`, `leaving`.
- `usePendingReview(moments, loaded)` (same folder) holds the list's state: rows animating out, saving, and the Undo toast. The dashboard and the Pending Confirmations page both use it.
- When `leaving`, the row slides right, fades, blurs, and collapses its height over `ROW_LEAVE_MS` (350ms, exported). The parent removes it after that.
- The wrapper has `focus-within:z-10`, so an open menu stays above the rows below.
- Rows carry their own `pb-2`, so the list uses `-mb-2` instead of `gap-2`.

### CourseRow (both "My Courses" / "Your Courses")
`<CourseRow course index href? trailing? />` is a ListRow with `py-3` and a soft lg IconTile from `courseTile(index)`. The text stack is the code, the name (`text-fg-secondary`), and the term. The role-specific right side goes in `trailing`.
- Professor trailing: student and moment counts, stacked and right-aligned.
- Student trailing: `pluralize(n, "moment")` above an `AvatarStack` of the course's vouchers, then a `ChevronRight` (`text-subtle`).

### MomentRow (student "Recent Moments", student and professor moment lists)
`<MomentRow moment href? person? commentCount? />` is a ListRow with a soft IconTile from `MOMENT_TYPES[moment.type]`, the title, a meta line `{courseCode} • {formatDate(date)} • {person}`, and a trailing `CommentCount` + `StatusBadge`. `moment` is the `Moment` type in `lib/types.ts`. `person` is whoever is on the other side ("Prof. Minea" for students, the student's name for professors).

### CommentCount
`<CommentCount count />` is a `MessageSquare` (14px) and the number (0 included), `h-7 rounded-full px-2 text-xs text-muted tabular-nums`, with "N comments" for screen readers. It looks the same on student and professor rows.

### MomentReview (client, professor moment page)
`<MomentReview moment />` goes at the bottom of the moment's Details card. Pending: `success` Confirm + `outline` Decline. Declined: a muted note and Confirm. Confirmed: nothing. Each change shows a Toast with Undo.

### CommentThread (client, moment pages)
`<CommentThread momentId currentEmail />` is a SectionCard with a moment's comments (oldest first, the user's own marked "You") and a box to add one. It keeps the moment's `commentCount` in the cached moments lists in step (`setCommentCount` in `lib/data/moments.ts`).

### MomentAttachments (client, moment pages)
`<MomentAttachments momentId status editable reviewer? />` is a SectionCard (`Paperclip` title icon) under the Details card, holding a 2–3 column grid of `bg-glass-subtle` tiles: an image thumbnail (`next/image` with `unoptimized`, since the signed URLs expire hourly), an inline `<video controls>`, or for a PDF a `FileText` tile that opens it, then the file name, size, and an open-in-new-tab link. Both sides can view. With `editable` (the student) and a `pending` moment, the header gets an "Add files" button and each tile a remove ✕. Otherwise the student sees a "locked" note. It lists again when the tab comes back after 45 minutes, so links don't go stale. The API calls and limits (PNG/JPEG/MP4/PDF, 4 MB, 5 per moment) are in `lib/moment-attachments.ts`.

### AttachFilesButton (client)
`<AttachFilesButton onPick disabled? />` is an outline `sm` button with a `Paperclip` that opens a hidden multi-file input limited to the allowed types. It's used by MomentAttachments and by the "Log a Moment" form, which uploads the picked files right after the moment is created.

### LinksField (client)
`<LinksField links onChange disabled? />` is the "Supporting links (optional)" list: up to 5 `Input`s labelled "Link 1"…"Link 5", each with a ghost ✕, and an outline "Add link" button. Used by the "Log a Moment" form and `MomentEditor`. The links are saved on the moment by the backend, and `MomentDetail` lists them under Details for both sides. Checks and limits are in `lib/moment-links.ts`.
