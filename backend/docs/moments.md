# Moments

Docs for `routes/moments.py`. A moment is a vouch request: a student logs something they did and asks a professor to confirm it. Moments are stored per profile, so they're still there after signing out and back in, and on any browser.

Each endpoint is called from one function in `frontend/lib/data/moments.ts` (editing is in `frontend/lib/moment-edit.ts`):

| Frontend function | Endpoint |
| --- | --- |
| `useMomentsFor(email, as)` | `GET /api/moments?as=student\|professor` |
| `createVouchRequest(student, input)` | `POST /api/moments` |
| `editMoment(id, changes)` | `PATCH /api/moments/{id}` |
| `setMomentStatus(id, status)` | `PATCH /api/moments/{id}/status` |

Every endpoint returns moments shaped like `MomentRecord` in `frontend/lib/types.ts`:

```json
{
  "id": "9b2e…",
  "title": "Final Project Presentation",
  "type": "presentation",
  "courseCode": "CS 320",
  "date": "2026-10-07",
  "status": "pending",
  "description": "Presented our auth design.",
  "links": ["https://github.com/team/vouch"],
  "studentName": "Dat Nguyen",
  "studentEmail": "dnguyen@umass.edu",
  "professorName": "Marius Minea",
  "professorEmail": "marius@umass.edu",
  "commentCount": 2
}
```

- `status` is `pending`, `confirmed` or `declined`.
- `description` is left out when there is none.
- `links` are the student's supporting links, `[]` when there are none. Both the student and the professor see them; the public profile doesn't.
- `studentName` and `professorName` fall back to the part of the email before `@`.
- `professorName` and `professorEmail` are left out only if the professor's account was deleted.
- `commentCount` is how many comments the moment has (`0` for a new one). The comments themselves are at `GET /api/moments/{id}/comments` (see `docs/comments.md`).

Every endpoint requires a bearer token (see `docs/auth.md`), so each can also return:
- 401 `Not authenticated` if there's no bearer token
- 401 `Invalid or expired access token` if Supabase rejects the token
- 403 `A university email address is required` if the email is on another domain
- 503 `Authentication service is unavailable` if Supabase can't be reached

## GET /api/moments

Lists the signed-in user's moments, newest first.

In the frontend: `apiFetch<MomentRecord[]>("/api/moments?as=student")`.

Query:
- `as=student` (the default): the moments the caller logged
- `as=professor`: the moments the caller was asked to confirm

Response: an array of moments (shape above), or `[]` if there are none.
```json
[
  {
    "id": "9b2e…",
    "title": "Final Project Presentation",
    "type": "presentation",
    "courseCode": "CS 320",
    "date": "2026-10-07",
    "status": "pending",
    "studentName": "Dat Nguyen",
    "studentEmail": "dnguyen@umass.edu",
    "professorName": "Marius Minea",
    "professorEmail": "marius@umass.edu",
    "commentCount": 0
  }
]
```

Errors:
- 401, 403, 503: see above
- 422 if `as` is anything other than `student` or `professor`

## POST /api/moments

Logs a moment and asks a professor to confirm it. It always starts as `pending`.

In the frontend: `apiFetch<MomentRecord>("/api/moments", { method: "POST", body: JSON.stringify(input) })`.

Request:
```json
{
  "title": "Final Project Presentation",
  "type": "presentation",
  "courseCode": "CS 320",
  "date": "2026-10-07",
  "description": "Presented our auth design.",
  "professorEmail": "marius@umass.edu",
  "links": ["https://github.com/team/vouch"]
}
```

- `title`: required, up to 120 characters
- `type`: one of `presentation`, `discussion`, `grade`, `meeting`, `tutoring`
- `courseCode`: required, up to 20 characters. Matched to the student's courses ignoring case and extra spaces (`cs  320` is `CS 320`). A new code adds a course, with the code as its name and the term from `date` (for example `Fall 2026`).
- `date`: `YYYY-MM-DD`
- `description`: optional, up to 1000 characters
- `links`: optional, up to 5 full `http://` or `https://` links of up to 2048 characters each
- `professorEmail`: an account on the university domain with the `professor` role. New sign-ups are `student`, so the role must be set before they can be asked.

Response (201): the new moment (shape above), with `"status": "pending"` and `"commentCount": 0`.

Vouch then emails the professor a link to `/professor/pending` in a background task, unless the professor turned email notifications off on their settings page.

Errors:
- 400 `Use the professor's @umass.edu email.` if the email is on another domain
- 400 `<email> isn't a professor on Vouch yet.` if no account has that email, or it isn't a professor
- 401, 403, 503: see above
- 422 if a field is missing, blank, too long, or `type` or `date` is invalid. `detail` is then a list of field errors, not a string, so `apiFetch()` reports it as "Unprocessable Entity". Check the fields in the form before sending.

The 400 messages are written to show to the student as-is.

## PATCH /api/moments/{id}

The student who logged a moment edits it. Send only the fields that change.

In the frontend: ``apiFetch<MomentRecord>(`/api/moments/${id}`, { method: "PATCH", body: JSON.stringify(changes) })``.

Request (any subset of these fields):
```json
{
  "title": "Final Project Presentation (updated)",
  "type": "presentation",
  "courseCode": "CS 320",
  "date": "2026-10-07",
  "description": "Presented our auth design and the demo.",
  "professorEmail": "marius@umass.edu",
  "links": ["https://github.com/team/vouch"]
}
```

- The fields and limits are the same as `POST /api/moments`.
- `description: null` or `""` clears the description. The other fields can't be `null`.
- `links` replaces the whole list. Send `[]` to remove them all.
- A new `courseCode` is matched or added the same way as when logging a moment.
- A new `professorEmail` sends the moment to that professor instead. The previous professor no longer sees it.

What happens to `status`:
- `pending` stays `pending`. The student can edit as often as they like before the professor acts.
- `confirmed` or `declined` goes back to `pending`, so the professor reviews the new version. The confirmation is cleared.
- Sending values that match what's already saved (or an empty body) changes nothing, so it doesn't undo a confirmation.

Response: the moment after the edit (shape above).

Errors:
- 400 `Use the professor's @umass.edu email.` if `professorEmail` is on another domain
- 400 `<email> isn't a professor on Vouch yet.` if no approved professor has that email
- 401, 403, 503: see above
- 404 `Moment not found` if there's no such moment or the caller isn't the student who logged it (the same answer either way, so ids can't be probed)
- 422 if a field is invalid, too long, blank, or `null` (other than `description`), or `id` isn't a UUID

## PATCH /api/moments/{id}/status

The professor a moment was sent to confirms or declines it. The dashboard's Undo sends `pending` to put it back.

In the frontend: ``apiFetch<MomentRecord>(`/api/moments/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) })``.

Request:
```json
{ "status": "confirmed" }
```

`status` is one of `confirmed`, `declined`, `pending`.

Response: the updated moment (shape above).

When the status is set to `confirmed`, Vouch schedules an email to the student with the moment title, unless the student turned email notifications off on their settings page. The email runs in a background task, so the response does not wait for delivery; email setup and troubleshooting are covered in `docs/approvals.md`.

Errors:
- 401, 403, 503: see above
- 404 `Moment not found` if there's no such moment or the caller isn't the professor it was sent to (the same answer either way, so ids can't be probed)
- 422 if `status` isn't one of the three values, or `id` isn't a UUID
