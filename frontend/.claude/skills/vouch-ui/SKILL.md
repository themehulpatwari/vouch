---
name: vouch-ui
description: Vouch frontend design system — Apple-style frosted glass over a drifting aurora background, role theming (student = green, professor = purple), tokens, motion, and the shared layout/components for the login pages and the student/professor dashboards. Use whenever building or changing ANY UI in the Vouch frontend (pages, components, styles, Tailwind classes, icons, animation, layout), so the student and professor dashboards stay visually identical apart from their accent color.
---

# Vouch UI

Vouch has two roles that share **one** design system. The student and professor apps differ only in their accent/aurora colors and their content. If you are about to build something that looks different between roles for any other reason, stop and use the shared component instead.

**Sources of truth:**
- **Layout and content:** `references/mockup.png` (student login, student dashboard, professor login, professor dashboard). Read it before building a new page.
- **Visual style:** this skill. The mockup's flat white cards were replaced by the glass style below. When they disagree, this skill wins.
- **Live reference:** the professor dashboard at `app/professor/(app)/dashboard/`.

## Stack

- Next.js 16 (App Router, Turbopack, `cacheComponents` on) + React 19 + TypeScript, dev server on `localhost:3000` (backend FastAPI CORS already allows it). Next 16 differs from older versions; read `frontend/AGENTS.md` and the bundled docs before using unfamiliar Next APIs.
- Tailwind CSS v4 through PostCSS (`postcss.config.mjs` + `@tailwindcss/postcss`), with tokens in `app/globals.css` (canonical copy: `references/tokens.css`). Don't switch back to the `@tailwindcss/turbopack` loader: with it, edits to `globals.css` never hot-reload.
- Icons: `lucide-react` 1.x only, outline style, `strokeWidth={1.75}` (2 on vivid tiles and active nav)
- Font: Inter via `next/font/google` (`--font-inter`); headings use `tracking-tight`
- Utility: `cn()` helper (`clsx` + `tailwind-merge`) in `lib/cn.ts`

## Visual style: glass on aurora

Think macOS/visionOS vibrancy with Cluely-smooth motion:

| Layer | How |
|---|---|
| **Background** | `<AuroraBackground />` (already inside `AppShell`): three soft radial blobs in the role's `--aurora-1..3` colors, drifting over 28–40s, with a faint film grain on top. Never put a solid background on a page; it hides the aurora and kills the glass. |
| **Panels** (cards, sidebar, section cards) | `glass rounded-card shadow-glass`. The `glass` utility is translucent white + `backdrop-blur(24px) saturate(180%)` + a white hairline border. `shadow-glass` adds a top inner highlight, a faint outer edge, and a soft drop shadow. |
| **Floating controls** (search, bell, active nav pill) | `glass-strong` (denser) + `shadow-glass`, usually `rounded-full` |
| **Rows inside a panel** | `bg-glass-subtle border border-glass-border`, **no blur** (nested blur is costly and looks muddy). On hover they lift: `bg-glass-strong shadow-glass -translate-y-px`. |
| **Filled buttons** | Top-lit gradient `bg-linear-to-b from-X/85 to-X`, inner white highlight, a glow in their own color, `active:scale-[0.96]`. Use `Button`; don't restyle. |
| **Stat icons** | `IconTile variant="vivid"`: Apple app-icon style gradient tile, white glyph, colored glow. List rows use the default `soft` pastel tiles. |
| **Menus** | Near-opaque `bg-surface/90` + blur + `shadow-overlay`, so text over busy rows stays readable |
| **Toasts** | Dark glass pill (`bg-fg/85` + blur), bottom center, with an Undo action |

**Motion.** Every transition uses `ease-smooth` (`cubic-bezier(0.22,1,0.36,1)`) at 300–500ms:
- Content enters with `animate-rise` (fade + rise + de-blur), staggered about 70ms apart.
- Changed numbers `animate-pop` (use `key={value}`).
- Menus `animate-menu-in`.
- Always pair animations with `motion-reduce:animate-none` / `motion-reduce:transition-none`.

⚠️ **The glass gotcha:** an element with `opacity < 1`, `filter`, or `backdrop-filter` becomes a "backdrop root". Any glass *inside* it can only blur what's inside that element, not the aurora, so it looks flat. Therefore:
- Put `animate-rise` **on the glass element itself** (`<Card className="animate-rise">`), never on a wrapper around glass.
- Children absolutely positioned over a glass input (icons, kbd hints) need `z-10`, because the input's backdrop-filter paints over earlier siblings.

## Logo

The app logo lives at `public/brand/logo.png` (1254×1254 source). **Always render it with `<Logo />` from `components/ui/Logo.tsx`**, never with a raw `<img>` or a new `next/image` import:

- `<Logo />`: mark + "Vouch" wordmark, links to `/`
- `<Logo markOnly size={56} href={null} />`: just the mark, bigger, not a link
- The favicon (`app/icon.png`) and iOS icon (`app/apple-icon.png`) are resized copies. If the logo changes, regenerate them with `sips -Z 256` / `sips -Z 180`.
- The logo stays purple on both roles. It's the brand, not the accent.

## The 6 rules

1. **Never hardcode colors.** No hex/rgb values in components and no raw Tailwind palette classes (`bg-green-600`, `text-purple-500`). Use token classes (`bg-accent`, `text-muted`, `bg-tile-blue-soft`, `bg-glass-subtle`), or `var(--token)` inside arbitrary values (`shadow-[0_8px_20px_-8px_var(--accent)]`). `white` is allowed only for glyphs on vivid fills and for glass highlight rings (`ring-white/60`).
2. **Role = one attribute.** Each role's layout sets `data-role="student"` or `data-role="professor"` on its root element. That swaps `--accent*`, `--page-bg`, and `--aurora-*`. Components never check the role to pick colors. They just use `accent`.
3. **Shared components live in `components/`, role pages live in `app/student/...` and `app/professor/...`.** Don't copy a component into a role folder to tweak it. Add a prop to the shared one.
4. **Semantic colors don't follow the role.** Confirmed/confirm actions are always `success` green, and pending is always `warning` amber, even on the purple professor dashboard.
5. **Moment types have fixed icon and color pairs** (table below). The same moment must look identical on both dashboards.
6. **Glass, not paint.** Surfaces are translucent glass over the aurora, with soft depth, generous whitespace, and 14px body text. Use only the tokenized shadows (`shadow-glass`, `shadow-glass-hover`, `shadow-overlay`) and radii (`rounded-control` 10 / `rounded-row` 14 / `rounded-card` 20 / `rounded-panel` 24 / `rounded-full`). Don't add new one-off colors, hard borders (`border-border` on glass), or flat white cards.

## Role theming

| | Student | Professor |
|---|---|---|
| `--accent` (buttons, links, active nav icon) | green `#23935F` | purple `#6547E5` (matches the logo) |
| `--accent-soft` | `#DCF3E7` | `#EBE6FF` |
| `--page-bg` (behind the aurora) | `#EEF5F2` | `#F1EFFA` |
| `--aurora-1/2/3` | mint / sky / lime | lavender / periwinkle / pink |
| Greeting name | gradient `from-accent to-tile-blue`, clipped to the text | same |
| Avatar | accent gradient, white initial, white ring | same |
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

This mapping is in one place in code: `lib/moment-types.ts` exports `MOMENT_TYPES` and `courseTile(index)`. Pass a course's index in the **unfiltered** list, so searching doesn't change its look.

## Stat card icon colors (dashboards, vivid tiles)

- Student: Courses `BookOpen`/green · Moments `FileText`/blue · Pending `Clock`/amber · Confirmed `CircleCheck`/green
- Professor: Students `Users`/blue · Pending `Clock`/amber · Confirmed `Check`/green · Requests `FileText`/purple

## Component inventory

Specs are in `references/components.md`. ✅ = built, use it. ⬜ = not built yet; whoever needs it first builds it in the shared folder, in the glass style.

```
components/
  layout/   ✅ AppShell  ✅ AuroraBackground  ✅ Sidebar  ✅ NavItem  ✅ TopBar
            ✅ PlaceholderPage  ✅ AuthLayout
  auth/     ✅ AuthGate (useCurrentUser)  ✅ SignInForm  ✅ SignOutPanel  ✅ ResetPasswordForm
  ui/       ✅ Logo  ✅ Button (+ buttonStyles)  ✅ Card  ✅ SectionCard  ✅ ViewAllLink
            ✅ StatCard  ✅ IconTile (soft | vivid)  ✅ StatusBadge  ✅ ListRow  ✅ Avatar
            ✅ SearchInput (⌘K)  ✅ NotificationBell  ✅ Menu  ✅ Toast  ✅ EmptyState
            ✅ AvatarStack  ✅ Input (+ Select, Textarea)  ✅ PasswordInput  ✅ GoogleButton  ✅ Divider  ✅ FormMessage
  domain/   ✅ ConfirmationRow  ✅ CourseRow (role-specific right side via `trailing`)
            ✅ MomentRow  ✅ CommentThread  ✅ MomentAttachments  ✅ AttachFilesButton  ✅ LinksField
lib/
  ✅ cn.ts  ✅ format.ts (formatDate, pluralize)  ✅ types.ts
  ✅ moment-types.ts  ✅ nav.ts (NAV.student, NAV.professor)
  ✅ mock/professor.ts  ✅ mock/student.ts  ✅ api.ts (apiFetch, getMe)  ✅ supabase.ts
```

The professor dashboard (`app/professor/(app)/dashboard/`) is the reference implementation. Copy its structure for the student dashboard:
- A server `page.tsx` loads data (mock for now)
- A client `*Dashboard.tsx` holds the state and uses the `rise(order)` stagger helper
- `app/<role>/(app)/layout.tsx` is just `<AppShell role="...">`

Page layouts (login and dashboards, with grid sizes) are in `references/pages.md`.

## Workflow when building UI

1. Look at `references/mockup.png` for the screen's layout, and at the professor dashboard for the style.
2. Check whether a component already exists in `components/`. Reuse it or extend it with a prop.
3. Use only token classes. If you need a color that doesn't exist, add it as a token in `globals.css` **and** in `references/tokens.css`. Don't add one-off values.
4. Check the screen under both `data-role` values. Anything shared should look correct in both green and purple.
5. Check it in a browser, not just the build. Glass bugs (flat panels, hidden icons) only show visually.
6. If you add or change a shared component, update `references/components.md` so the other dashboard's developer (and their Claude) finds it.

## Don'ts

- Don't use `if (role === "professor") className="bg-purple-..."`. Use `data-role` + `accent` instead.
- Don't use emoji as icons. The only exception is the 👋 in the student welcome heading.
- Don't use filled or duotone icons, or icon packs other than lucide.
- Don't put a solid `bg-*` on page-level containers. It covers the aurora.
- Don't nest `glass` inside `glass` for list items. Use `bg-glass-subtle` rows.
- Don't animate a wrapper around glass (see the glass gotcha above).
- Don't pass lucide icons from a server component to a client component as props; functions can't cross that boundary. Look the icon up inside the client component instead (see how `Sidebar` reads `NAV[role]`).
- Don't use a centered narrow layout for dashboards. They're full width with a floating glass sidebar.
