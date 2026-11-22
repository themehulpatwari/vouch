# Notifications

Docs for `routes/notifications.py`. This is what the bell (`components/ui/NotificationBell.tsx`) shows when it's clicked: a list of recent notifications, each with its date.

There's no notifications table, so nothing is stored. Each notification is built from the moment it's about, so it always matches what the moment says now. There are no unread counts and no read state, by design: the bell shows no number or dot for these, it just lists them.

| Endpoint | Who |
| --- | --- |
| `GET /api/notifications` | any signed-in user |

## GET /api/notifications

The caller's recent notifications, newest first, at most 50. Which ones depends on the caller's role, so the frontend doesn't pass anything:
- **Professor:** one `request` for each vouch request a student sent them, whatever its status is now.
- **Student** (anyone who isn't a professor): one `confirmed` or `declined` for each of their moments the professor confirmed or declined. Pending moments aren't listed.

In the frontend: `apiFetch<NotificationRecord[]>("/api/notifications")`.

Response: an array of notifications, or `[]` if there are none.
```json
[
  {
    "id": "declined:4c1a…",
    "kind": "declined",
    "momentId": "4c1a…",
    "momentTitle": "Office Hours Discussion",
    "courseCode": "CS 320",
    "name": "Marius Minea",
    "message": "Marius Minea declined Office Hours Discussion.",
    "date": "2026-11-20T15:02:11.481203+00:00",
    "comment": "Please add what we talked about."
  },
  {
    "id": "confirmed:9b2e…",
    "kind": "confirmed",
    "momentId": "9b2e…",
    "momentTitle": "Final Project Presentation",
    "courseCode": "CS 320",
    "name": "Marius Minea",
    "message": "Marius Minea confirmed Final Project Presentation.",
    "date": "2026-11-18T09:30:00.120034+00:00"
  }
]
```

A professor's list looks the same, with `request` items:
```json
{
  "id": "request:9b2e…",
  "kind": "request",
  "momentId": "9b2e…",
  "momentTitle": "Final Project Presentation",
  "courseCode": "CS 320",
  "name": "Dat Nguyen",
  "message": "Dat Nguyen requested a vouch for Final Project Presentation.",
  "date": "2026-11-17T14:12:45.002311+00:00"
}
```

Fields:
- `id` is `<kind>:<momentId>`. Each moment gives at most one notification, so it's unique (use it as the React `key`).
- `kind` is `request`, `confirmed` or `declined`.
- `momentId` links to the moment's page: `/professor/moments/{momentId}` or `/student/moments/{momentId}`.
- `name` is the other person: the student for a `request`, the professor for `confirmed` and `declined`. It falls back to the part of the email before `@`, and is left out only if that account was deleted (`message` then says "A student" or "Your professor").
- `message` is written to show as-is.
- `date` is an ISO timestamp:
  - `request`: when the student sent it
  - `confirmed`: when the professor confirmed it
  - `declined`: when the professor last commented on it. The database doesn't store when a moment was declined, so this is the closest time it has. If the professor never commented, `date` is left out.
- `comment` (`declined` only) is the professor's latest comment on the moment, so the student can see why. It's left out if there's none. The whole thread is at `GET /api/moments/{id}/comments` (see `docs/comments.md`).

Good to know:
- A confirmed or declined moment the student edits goes back to `pending` (see `docs/moments.md`), so it leaves the student's list until the professor acts again.
- A `request` keeps the date it was first sent, even after the student edits it.
- Undo on the professor dashboard sets a moment back to `pending`, so it leaves the student's list too.

Errors (from the bearer token, see `docs/auth.md`):
- 401 `Not authenticated` if there's no bearer token
- 401 `Invalid or expired access token` if Supabase rejects the token
- 403 `A university email address is required` if the email is on another domain
- 503 `Authentication service is unavailable` if Supabase can't be reached
