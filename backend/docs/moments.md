# Moments

Docs for `routes/moments.py`. A moment is a "vouch request": a student logs something they did and asks a professor to confirm it. Every endpoint needs the `Authorization: Bearer <token>` header (see `docs/auth.md`).

Moments are stored per profile, so they're still there after signing out and back in, and on any browser. Each endpoint replaces one function in `frontend/lib/data/moments.ts`:

| Frontend function | Endpoint |
| --- | --- |
| `useMomentsFor(email, as)` | `GET /api/moments?as=student\|professor` |
| `createVouchRequest(student, input)` | `POST /api/moments` |
| `setMomentStatus(id, status)` | `PATCH /api/moments/{id}/status` |

Every endpoint returns moments shaped like `MomentRecord` in `frontend/lib/types.ts`:

```json
{
  "id": "9b2e...",
  "title": "Final Project Presentation",
  "type": "presentation",
  "courseCode": "CS 320",
  "date": "2026-10-07",
  "status": "pending",
  "description": "Presented our auth design.",
  "studentName": "Dat Nguyen",
  "studentEmail": "dnguyen@umass.edu",
  "professorName": "Marius",
  "professorEmail": "marius@umass.edu"
}
```

`description` is left out when there is none. A name falls back to the part of the email before the `@`. `professorName` and `professorEmail` are left out only if the professor's account was deleted.

## GET /api/moments

Lists the caller's moments, newest first.

Query:
- `as=student` (default): the moments the caller logged
- `as=professor`: the moments the caller was asked to confirm

Response: an array of moments (above). Empty if there are none.

Errors: 401 if the token is missing or invalid, 422 if `as` is anything else.

## POST /api/moments

Logs a moment and asks a professor to confirm it. It always starts as `pending`.

Request:
```json
{
  "title": "Final Project Presentation",
  "type": "presentation",
  "courseCode": "CS 320",
  "date": "2026-10-07",
  "description": "Presented our auth design.",
  "professorEmail": "marius@umass.edu"
}
```

- `type`: one of `presentation`, `discussion`, `grade`, `meeting`, `tutoring`
- `courseCode`: matched to the student's courses, ignoring case and extra spaces. A new code adds a course with the code as its name and the term from `date` (for example "Fall 2026").
- `description`: optional, up to 1000 characters
- `professorEmail`: must belong to a Vouch account with the `professor` role

Response (201): the new moment.

Errors:
- 400 `Use the professor's @umass.edu email.`
- 400 `You can't vouch for your own moment. Pick a professor.`
- 400 `<email> isn't a professor on Vouch yet.` (no account, or the account isn't a professor)
- 401 if the token is missing or invalid
- 422 if a field is missing, blank, too long, or `type`/`date` is invalid

## PATCH /api/moments/{id}/status

The professor asked to confirm a moment confirms or declines it. The dashboard's Undo sends `pending` to put it back.

Request:
```json
{ "status": "confirmed" }
```

`status` is one of `confirmed`, `declined`, `pending`.

Response: the updated moment.

Errors:
- 401 if the token is missing or invalid
- 404 `Moment not found` if there's no such moment or the caller isn't the professor it was sent to (the same answer either way, so ids can't be probed)
- 422 if `status` or the id is invalid
