# Professor verification

Checks that a signed-in professor account is a verified professor, and routes it:

- **approved**: redirects to `/professor/dashboard`
- **pending**: "Your request is being reviewed", with the request date and the account's email
- **none**: Eric's approval request form (`ProfessorApprovalForm`), unchanged

Files (all new, nothing existing was changed):

- `app/professor/verify/page.tsx`: the page, inside the professor `AuthLayout`
- `components/auth/ProfessorVerificationPanel.tsx`: checks the session, calls the lookup, shows the state
- `lib/professor-verification.ts`: `isVerificationAvailable()` and `getProfessorVerification()`

## Turning it on

The check is off until the backend lookup exists. Then add this to `frontend/.env.local` and restart Next:

```
NEXT_PUBLIC_PROFESSOR_VERIFICATION_PATH=/the/agreed/path
```

The path must start with `/`. Until it's set, `/professor/verify` says verification isn't on yet and links to the dashboard.

## Not hooked up yet

Nothing sends professors to `/professor/verify` yet. Doing that means changing files other people own, so it needs their OK first. Either:

- `components/auth/AuthGate.tsx` (Andy): for `role="professor"`, call `getProfessorVerification()` after the session check and `router.replace("/professor/verify")` unless the status is `approved`. This also covers someone typing a dashboard URL directly.
- or `lib/auth.ts` (Andy): send the professor Google sign-in back to `/professor/verify` instead of `/professor/dashboard`. Simpler, but doesn't stop direct dashboard visits.

Optional, in `components/auth/ProfessorApprovalForm.tsx` (Eric): an `email` prop to pre-fill and lock the email to the signed-in account.

## Backend contract (not built yet)

`getProfessorVerification()` calls the path with `apiFetch`, so it sends the Supabase access token:

```
GET <NEXT_PUBLIC_PROFESSOR_VERIFICATION_PATH>
Authorization: Bearer <access token>
```

```json
{ "status": "pending", "submittedAt": "2026-10-30T15:00:00Z" }
```

- `status` is `approved` (the profile's role is `professor`), `pending` (an approval request for this account is waiting for review), or `none`. Any other value is shown as an error.
- `submittedAt` is the pending request's timestamp. Leave it out for the other statuses.
- Look up the account from the token (`get_current_user`), never from an email in the request, so nobody can check someone else's status.
- 401/403/503 as in `backend/docs/auth.md`.

For **pending** to work, Eric's approval request endpoint has to store each request (there's no table for that yet) and tie it to the signed-in account. Its 409 should mean the same thing as `pending` here. Still to decide: what a declined request returns.

These checks only control what the browser shows. Backend endpoints for professors must check the role themselves.
