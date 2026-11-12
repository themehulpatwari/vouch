# Comments

Docs for `routes/comments.py`. Each moment has one flat thread of comments shared by the student who logged it and the professor asked to vouch for it. Comments can be added whatever the moment's status is (`pending`, `confirmed` or `declined`), and can't be edited or deleted.

Comments are stored in `moment_comments` (migration `20261112000000_moment_comments.sql`). Moments from `GET /api/moments` include a `commentCount` (see `docs/moments.md`), so a list can show how many comments each moment has without loading every thread.

| Endpoint | Who |
| --- | --- |
| `GET /api/moments/{id}/comments` | the moment's student or professor |
| `POST /api/moments/{id}/comments` | the moment's student or professor |

Both endpoints return comments shaped like `CommentRecord` in `frontend/lib/types.ts`:

```json
{
  "id": "5b8b…",
  "body": "Can you add a link to the slides?",
  "createdAt": "2026-11-12T18:45:49.222093+00:00",
  "authorName": "Marius Minea",
  "authorEmail": "marius@umass.edu",
  "authorRole": "professor"
}
```

- `authorRole` is `student` or `professor`, depending on which side of the moment the author is on. It isn't stored, so it can't disagree with the moment.
- `authorName` falls back to the part of the email before `@`.
- `authorName`, `authorEmail` and `authorRole` are left out only if the author's account was deleted. Their comments stay in the thread.

Both endpoints require a bearer token (see `docs/auth.md`), so each can also return:
- 401 `Not authenticated` if there's no bearer token
- 401 `Invalid or expired access token` if Supabase rejects the token
- 403 `A university email address is required` if the email is on another domain
- 503 `Authentication service is unavailable` if Supabase can't be reached

And both return:
- 404 `Moment not found` if there's no such moment, or the caller isn't its student or professor (the same answer either way, so ids can't be probed)
- 422 if `id` isn't a UUID

## GET /api/moments/{id}/comments

Lists the moment's comments, oldest first.

In the frontend: ``apiFetch<CommentRecord[]>(`/api/moments/${id}/comments`)``.

Response: an array of comments (shape above), or `[]` if there are none.

Errors: 401, 403, 404, 422, 503 (see above).

## POST /api/moments/{id}/comments

Adds a comment from the signed-in user.

In the frontend: ``apiFetch<CommentRecord>(`/api/moments/${id}/comments`, { method: "POST", body: JSON.stringify({ body }) })``.

Request:
```json
{ "body": "Can you add a link to the slides?" }
```

- `body`: required, trimmed, then 1 to 1000 characters

Response (201): the new comment (shape above).

Errors:
- 401, 403, 404, 503: see above
- 422 if `body` is missing, blank, or over 1000 characters, or `id` isn't a UUID. `detail` is then a list of field errors, not a string, so `apiFetch()` reports it as "Unprocessable Entity". Check the length in the form before sending.
