# Vouch page layouts

## Routes

```
app/
  layout.tsx                 Inter font, globals.css
  page.tsx                   landing / role picker → links to the two logins
  student/
    login/page.tsx           AuthLayout role="student"
    (app)/layout.tsx         AppShell role="student"
    (app)/dashboard/page.tsx
    (app)/courses, moments, vouchers, briefs, requests, settings
  professor/
    login/page.tsx           AuthLayout role="professor"
    (app)/layout.tsx         AppShell role="professor"
    (app)/dashboard/page.tsx
    (app)/students, courses, pending, confirmed, requests, settings
```

Login pages sit outside `(app)`, so they don't get the sidebar. They must still set `data-role` themselves through `AuthLayout`.

## Login pages (shared AuthLayout)

| | Student | Professor |
|---|---|---|
| Headline | Build your academic story. | Support your students' success. |
| Subtext | Log what you do, get it confirmed, and generate strong letters of recommendation. | Review and confirm their academic contributions to help them get strong recommendations. |
| Form title | Student Sign In | Professor Sign In |
| Email placeholder | you@umass.edu | professor@umass.edu |
| Below button | Don't have an account? **Sign up** (accent link) | **Forgot password?** (accent link, centered), then "Don't have an account? **Contact your department.**" |
| Illustration bubbles | document, graduation cap, checkbox | document, star |

Built as `<SignInForm role />`. The form order is: title, helper text, GoogleButton, Divider "or", Email, Password, then a primary Button "Sign In" (full width), then the footer links. The same panel switches to sign-up (students) and forgot-password. The logout and reset-password pages reuse AuthLayout with `SignOutPanel` / `ResetPasswordForm`. Use `gap-4` between fields and `mb-6` after the helper text.

## Dashboards (shared skeleton)

```
AppShell
└─ main
   ├─ TopBar                                                        (title + subtitle | actions)
   ├─ grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6     (4 × StatCard)
   └─ grid grid-cols-1 xl:grid-cols-[1.15fr_1fr] items-start gap-5  (left SectionCard | right SectionCard)
```

Responsive (as built on the professor dashboard; use the same classes on the student one):
- Stat cards: 1 column on phones, 2 from `sm`, 4 from `xl`.
- The two sections stack until `xl`. Below that, the sidebar leaves too little room for two columns.
- The search box hides below `sm`.
- The sidebar collapses to an icon rail below `md`.

Entrance motion: TopBar text rises first, then the 4 stat cards and the 2 sections rise in order, each about 70ms after the last. Use the `rise(order)` helper in `ProfessorDashboard.tsx`, which spreads `className` + `style.animationDelay` onto the glass element itself.

Interactions on the professor dashboard (reuse these patterns):
- Confirm/Decline update the stat cards immediately, collapse the row, pull the next pending item up, and show an Undo toast.
- The TopBar search filters both sections live (case-insensitive), with a search-specific EmptyState when nothing matches.
- The pending count shows as a `warning` chip next to the section title, and the notification dot hides when nothing is pending.

### Student dashboard
- Title: `Welcome back, {firstName}! 👋`. Subtitle: "Keep track of your courses, moments, and recommendation requests."
- TopBar actions: primary "Log a Moment" (`Plus`) and Avatar.
- Stats: 3 Courses "Active this semester" · 12 Moments "Total logged" · 2 Pending "Awaiting confirmation" · 8 Confirmed "Confirmed moments"
- Left: **Recent Moments** (View all), up to 4 MomentRows.
- Right: **My Courses** (Add Course), CourseRows with moment count and avatars.

### Professor dashboard
- Title: `Welcome, Prof. {lastName}!`. Subtitle: "Review and confirm student contributions."
- TopBar actions: SearchInput, NotificationBell, Avatar.
- Stats: 18 Students "This semester" · 6 Pending "Awaiting your review" · 42 Confirmed "Total confirmed" · 5 Requests "For recommendation letters"
- Left: **Pending Confirmations** (View all), up to 4 ConfirmationRows.
- Right: **Your Courses** (View all), CourseRows with student and moment counts.

## Empty / loading states
- Session check: `AuthGate` (inside `AppShell`) shows a dashboard-shaped skeleton until `GET /auth/me` answers, a wrong-domain card on 403, and a retry card if the server can't be reached.
- Loading: skeleton blocks shaped like the final rows (`bg-glass-subtle border border-glass-border animate-pulse rounded-row h-14`), not spinners.
- Empty section: a centered IconTile (`md`, the section's main color), a `text-sm font-medium` line, and a `text-xs text-muted` hint, plus a primary or link CTA when the user can act ("Log your first moment").
