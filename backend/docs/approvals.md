# Professor approvals

Docs for `routes/approvals.py`. A professor asks for professor access, and an admin approves or rejects the request. Approving sets the profile's `role` to `professor`, which `POST /api/moments` checks before a student can ask that professor to vouch.

Requests are stored in `professor_approvals` (migration `20261102000000_professor_approvals.sql`).

**Testing both sides with one account:** add the account's email to `DUAL_ROLE_EMAILS` in `backend/.env` (comma-separated), then restart the backend. That account then counts as a professor (it's `approved`, and students can ask it to vouch) *and* as a student (it has a public profile page, and professors can view its profile), whatever its `role` column says. Its notifications include both kinds. The checks are in `roles.py`. Leave it blank in production.

| Endpoint | Who | Used by |
| --- | --- | --- |
| `POST /approvals` | anyone, no sign-in | `frontend/lib/professor-approval.ts` (`NEXT_PUBLIC_PROFESSOR_APPROVAL_PATH=/approvals`) |
| `GET /approvals/status` | signed in | `frontend/lib/professor-verification.ts` (`NEXT_PUBLIC_PROFESSOR_VERIFICATION_PATH=/approvals/status`) |
| `GET /approvals/me` | signed in | the caller's latest request row, or `null` |
| `GET /approvals/pending` | admin | the review queue |
| `POST /approvals/{id}/approve` | admin | |
| `POST /approvals/{id}/reject` | admin | |

## POST /approvals

```json
{
  "full_name": "Ada Prof",
  "email": "prof@umass.edu",
  "department": "Computer Science",
  "title": "Assistant Professor",
  "reason": "I teach CS 320."
}
```

Text is trimmed and the email lowercased. Returns 201 with the saved row, then emails the admins (see Email notifications).

- 403 `A university email address is required` if the email isn't on `UNIVERSITY_EMAIL_DOMAIN`
- 409 `Already approved as a professor`
- 409 `A request already exists for this email` if one is already pending (only one pending request per email)
- 422 if a field is missing or too long (100 characters, 254 for email, 1000 for reason)

## GET /approvals/status

The signed-in account's state, read from the token, never from input:

```json
{ "status": "pending", "submittedAt": "2026-11-02T15:00:00Z" }
```

- `approved`: the profile's role is `professor`
- `pending`: the latest request is waiting for review. `submittedAt` is only sent for this status.
- `none`: no request, or the latest was rejected. The frontend shows the request form again, so they can send a new one.

## Admin endpoints

All three return 403 `Admin access required` unless the caller's profile has `is_admin = true`.

- `GET /approvals/pending`: `{ "pending": [row, ...] }`, oldest first. Each row also has `username` (the email before `@`).
- `POST /approvals/{id}/approve` and `/reject`: `{ "approval": row }`, with `status`, `reviewed_by` and `reviewed_at` set. 409 `Request not found or already reviewed` if the id is wrong or the request isn't pending anymore.
- After responding, the professor is always emailed. Pending applicants may not have a profile or a chance to manage professor notifications yet. A 409 sends nothing, so a double click or a second admin never sends a second email.

Approving someone who has never signed in: there's no profile yet, so nothing is updated. The `profiles_apply_professor_approval` trigger (migration `20261102010000_apply_professor_approval_on_signup.sql`) makes their profile a professor when it's created on first sign-in.

## Making someone an admin

There's no admin page or endpoint for this on purpose. In Supabase → Table Editor → `profiles`, find the account (they must have signed in once) and set `is_admin` to `true`. Or in the SQL editor:

```sql
update profiles set is_admin = true where email = 'someone@umass.edu';
```

Admins call the admin endpoints with their own access token, e.g. from `/docs` (FastAPI's Swagger page) using **Authorize**.

The same flag decides who gets the "new request" email (see Email notifications), so making someone an admin is the only step. Setting it back to `false` stops both their access and their emails.

## Admin page

Go to `/admin` in the frontend (e.g. http://localhost:3000/admin). It isn't in the sidebar, so admins open it directly or follow the link in the notification email.

- Sign in first with the admin account (any login page works, e.g. `/student/login`), then open `/admin`.
- It lists `GET /approvals/pending`. **Approve** and **Reject** call the endpoints above. Reject asks for confirmation first.
- Non-admin accounts see "This account isn't an admin" (the backend's 403).

Code: `frontend/app/admin/page.tsx`, `frontend/components/admin/ApprovalQueue.tsx`, `frontend/lib/admin.ts`.

## Email notifications

Three emails, all in `emails.py`:

| When | To | Function | Link |
| --- | --- | --- | --- |
| `POST /approvals` saves a request | every admin (`is_admin = true`), plus any `ADMIN_EMAIL` extras | `notify_admins_of_request` | `/admin` |
| An admin approves it | the professor (always sent) | `notify_professor_of_approval` | `/professor/login` |
| An admin rejects it | the professor (always sent) | `notify_professor_of_rejection` | `/professor/request-approval`, to ask again |

The rejection email is neutral on purpose: no reason (none is stored) and nothing about which admin reviewed it.

They're sent from a Gmail account over SMTP with an app password, in a FastAPI background task. The response doesn't wait for it, and a failed email never fails the request: it's logged, and the request or review is still saved. Access decision emails and admin alerts are not controlled by the email preference.

Requests added by hand in Supabase don't send an email, because only the endpoint sends.

New emails go in `emails.py` too: write a `notify_...()` function there that calls `send_email(to, subject, html)`, and schedule it from the route with `background_tasks.add_task(...)`. Always `html.escape()` anything a user typed.

### Env vars (`backend/.env`)

```
GMAIL_SENDER=vouch.notifications@gmail.com      # the Gmail account that sends
GMAIL_APP_PASSWORD=abcd efgh ijkl mnop          # an app password for that account, not its real password
ADMIN_EMAIL=                                    # optional extras, comma-separated (see below)
APP_BASE_URL=http://localhost:3000              # the FRONTEND (Next.js), for links in emails
```

**Who gets the admin email:** every profile with `is_admin = true`, looked up when the email is sent, so it's the same people who can open `/admin`. No env var is needed, locally or deployed. `ADMIN_EMAIL` is optional: comma-separated addresses that also get the email without being admins (e.g. a shared team inbox). Duplicates and capitalization are ignored. If the database lookup fails, the error is logged and only the `ADMIN_EMAIL` extras are emailed.

`APP_BASE_URL` must be where the **frontend** runs (`:3000` locally), not the backend API (`:8000`): every link in the emails opens a page in the app. When deployed, set it to the deployed frontend's URL. Nothing else in the backend uses it.

If `GMAIL_SENDER` or `GMAIL_APP_PASSWORD` is missing, emails are skipped with a warning in the server log. Tests always run with them blank (`tests/conftest.py`), so they never send real email.

### Team sending account

The team shares one sending account: **`vouch.notifications@gmail.com`**. Ask Daniela for its app password, then put both in your `backend/.env`:

```
GMAIL_SENDER=vouch.notifications@gmail.com
GMAIL_APP_PASSWORD=<ask Daniela>
```

Everyone shares one database, so the admin email goes to **every** admin on the team, whoever's backend sent it. A test request from your machine lands in all admins' inboxes. Keep the admin list to the people testing it, and mark test requests clearly (e.g. reason: "TEST").

Never commit the app password or paste it anywhere public (issues, PRs, screenshots). If it leaks, Daniela can revoke it at https://myaccount.google.com/apppasswords and make a new one, and everyone updates their `.env`.

The setup below is only needed to make a new sending account, e.g. for deployment.

### One-time setup (new sending account)

1. **Pick the sending account.** Use a personal Gmail account (a new one like `vouch.notifications@gmail.com` is cleanest), not a @umass.edu account: UMass's Google Workspace may not allow app passwords.
2. **Turn on 2-Step Verification** for that account (Google Account → Security). App passwords only exist once it's on.
3. **Create an app password:** Google Account → Security → **App passwords** (or go to https://myaccount.google.com/apppasswords), name it "Vouch", and copy the 16-character password into `GMAIL_APP_PASSWORD`. Spaces are fine; they're removed before logging in.
4. Fill in `GMAIL_SENDER` and `APP_BASE_URL`, then restart the server.

Send yourself a test from `backend/`:

```bash
../.venv/bin/python -c "import emails; print(emails.send_email(['you@umass.edu'], 'Vouch test', '<p>It works</p>'))"
```

`True` means Gmail accepted it. `False` means check the logged reason.

Gmail limits a personal account to about 500 emails a day, far more than this needs.

### If no email arrives

Look at the backend's terminal output:

- `Gmail isn't configured`: `GMAIL_SENDER` or `GMAIL_APP_PASSWORD` is missing from `backend/.env`, or the server wasn't restarted.
- `Gmail rejected the login ... 535`: the app password is wrong or was revoked, or 2-Step Verification was turned off (which deletes all app passwords). Make a new one.
- `Couldn't send email through Gmail: timed out` (or `Connection refused`): the server can't reach `smtp.gmail.com:465`. Locally that's usually a network or VPN blocking it; once deployed, see the caveat below.
- `No recipients; skipping email: New professor access request`: nobody has `is_admin = true` and `ADMIN_EMAIL` is blank. See [Making someone an admin](#making-someone-an-admin).
- `Couldn't look up admins in profiles`: the database query failed (check `SUPABASE_SECRET_KEY`). Only `ADMIN_EMAIL` extras were emailed.
- No error at all: check the spam folder (the admins' for requests, the professor's for approvals and rejections).
- The link opens the wrong page or `{"detail":"Not Found"}`: `APP_BASE_URL` points at the backend (`:8000`). Set it to the frontend, `http://localhost:3000`, and restart.

### ⚠️ Before deploying: some hosts block SMTP

SMTP works anywhere it can connect to `smtp.gmail.com` on port 465, which is true on your laptop. Many hosting services block outgoing SMTP ports (25, 465, 587) to stop spam, often on free or hobby plans. Render's and Railway's free tiers and new DigitalOcean droplets have done this, for example. Policies change, so check your host's docs for "SMTP" or "outbound ports" before relying on it.

If the host blocks SMTP, requests still save and show on `/admin`, but every email fails with the timeout above. To fix it, keep everything else and only change `send_email()` in `emails.py` to send over HTTPS (port 443, never blocked) instead:

- **Gmail API:** the same Gmail account, through Google's HTTP API. It needs a Google Cloud project with an OAuth client and a refresh token. The OAuth app has to be **In production**, or the token expires after 7 days. Google may ask for a homepage and privacy policy URL to publish if `gmail.send` is listed on the consent screen; leave it off that list.
- **An email service** like Brevo (free plan; verify one sender address by clicking a link, no domain needed) or Resend (needs a domain you own to email more than one address).

`notify_admins_of_request()`, the routes, and the admin lookup stay the same either way. Only the tests for `send_email` need updating.

## Testing the approval flow locally

Everyone uses the same Supabase project, so requests, approvals and admin flags are shared across the team.

**1. Env files.** Get the values privately from a teammate (never through the repo):

- `backend/.env`, from `backend/.env.example`: `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SECRET_KEY` and `UNIVERSITY_EMAIL_DOMAIN` are required; the backend won't start without them.
- The Gmail values are optional. Without them, requests still save and show on `/admin`, and the log says `Gmail isn't configured`. To get emails too, see [Team sending account](#team-sending-account).
- `frontend/.env.local`, from `frontend/.env.example`. Keep `NEXT_PUBLIC_PROFESSOR_APPROVAL_PATH=/approvals` and `NEXT_PUBLIC_PROFESSOR_VERIFICATION_PATH=/approvals/status`. If either is missing, the request form can't submit or unapproved professors get into the dashboard.

**2. Two accounts.**

- An **admin**: sign in once, then have someone run `update profiles set is_admin = true where email = 'you@umass.edu';` in the Supabase SQL editor (see [Making someone an admin](#making-someone-an-admin)).
- A **requester**: a different @umass.edu account whose role isn't `professor`. Use a private window so both can be signed in at once.

**3. Walk through it** (backend and frontend both running):

1. As the requester, sign in at `/professor/login`. You land on `/professor/verify` with the request form. Submit it.
2. Reload: "Your request is being reviewed". If Gmail is set up, every admin gets the notification.
3. As the admin, open `/admin`. The request is listed. Click **Approve**. If Gmail is set up, the requester's inbox gets "Your Vouch professor access was approved".
4. As the requester, reload (or use the email's sign-in link): you're sent to `/professor/dashboard`.
5. To test again with the same account, undo it with [Removing professor access](#removing-professor-access). Rejecting instead of approving puts the requester back on the form, and emails them a link to send a new request.

## Reviewing without the API

The Supabase SQL editor works too, as a fallback. See who's waiting:

```sql
select id, full_name, email, department, title, reason, created_at
from professor_approvals where status = 'pending' order by created_at;
```

Approve one (does what `POST /approvals/{id}/approve` does):

```sql
with approved as (
  update professor_approvals
  set status = 'approved', reviewed_at = now()
  where email = 'prof@umass.edu' and status = 'pending'
  returning email
)
update profiles set role = 'professor'
where email in (select email from approved);
```

Reject one:

```sql
update professor_approvals set status = 'rejected', reviewed_at = now()
where email = 'prof@umass.edu' and status = 'pending';
```

## Removing professor access

Run both, with the person's email in each:

```sql
-- 1. Make them a student again
update profiles
set role = 'student'
where lower(email) = lower('prof@umass.edu');

-- 2. Mark their approval as rejected
update professor_approvals
set status = 'rejected', reviewed_at = now()
where lower(email) = lower('prof@umass.edu') and status = 'approved';
```

- Step 1 removes access right away. Their next visit to a professor page sends them to `/professor/verify`, which shows the request form again.
- Step 2 keeps the `profiles_apply_professor_approval` trigger from making them a professor again if their profile is ever recreated, and keeps the request history accurate.

Check it worked (expect `role = student` and no `approved` rows):

```sql
select p.email, p.role, a.status
from profiles p
left join professor_approvals a on lower(a.email) = lower(p.email)
where lower(p.email) = lower('prof@umass.edu');
```

Moments already sent to them are kept, including confirmed ones. Students just can't send them new requests. They can request access again, and an admin has to approve it.

Signed-in endpoints can also return 401/403/503 as in `docs/auth.md`.
