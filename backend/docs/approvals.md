# Professor approvals

Docs for `routes/approvals.py`. A professor asks for professor access, and an admin approves or rejects the request. Approving sets the profile's `role` to `professor`, which `POST /api/moments` checks before a student can ask that professor to vouch.

Requests are stored in `professor_approvals` (migration `20261102000000_professor_approvals.sql`).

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

Text is trimmed and the email lowercased. Returns 201 with the saved row.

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

Approving someone who has never signed in: there's no profile yet, so nothing is updated. The `profiles_apply_professor_approval` trigger (migration `20261102010000_apply_professor_approval_on_signup.sql`) makes their profile a professor when it's created on first sign-in.

## Making someone an admin

There's no admin page or endpoint for this on purpose. In Supabase → Table Editor → `profiles`, find the account (they must have signed in once) and set `is_admin` to `true`. Or in the SQL editor:

```sql
update profiles set is_admin = true where email = 'someone@umass.edu';
```

Admins call the admin endpoints with their own access token, e.g. from `/docs` (FastAPI's Swagger page) using **Authorize**.

## Reviewing without the API

Until there's an admin page, the Supabase SQL editor is the easiest way. See who's waiting:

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
