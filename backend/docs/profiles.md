# Profiles

Docs for `routes/profiles.py`. A user's own profile, and the read-only page a student can share. A profile's id is the Supabase user id, so the same account gets the same profile, and the same data, every time it signs in.

The database creates a profile when someone signs up (the `handle_new_user` trigger). If an older account has none, the backend creates it on that account's first request. New profiles have role `student`.

For backend code: depend on `get_current_profile` to get the caller's `profiles` row in an endpoint (its id, `role`, `email`, `full_name`, ...):

```python
from routes.profiles import get_current_profile

@router.get("/mine")
def mine(profile: dict = Depends(get_current_profile)):
    ...  # filter every query by profile["id"]
```

| Frontend use | Endpoint |
| --- | --- |
| Load the signed-in user's profile | `GET /api/profiles/me` |
| Save the profile form | `PATCH /api/profiles/me` |
| A professor viewing a student who sent them a moment | `GET /api/profiles/students/{email}` |
| The public page anyone with the link can open | `GET /api/profiles/public/{shareToken}` |

`/me` and `/students` endpoints require a bearer token (see `docs/auth.md`), so they can also return:
- 401 `Not authenticated` if there's no bearer token
- 401 `Invalid or expired access token` if Supabase rejects the token
- 403 `A university email address is required` if the email is on another domain
- 503 `Authentication service is unavailable` if Supabase can't be reached

## GET /api/profiles/me

Returns the signed-in user's profile, shaped like `Profile` in `frontend/lib/types.ts`.

In the frontend: `apiFetch<Profile>("/api/profiles/me")`.

Response:
```json
{
  "id": "6f1c…",
  "role": "student",
  "email": "dnguyen@umass.edu",
  "fullName": "Dat Nguyen",
  "firstName": "Dat",
  "avatarUrl": "https://lh3.googleusercontent.com/…",
  "major": "Computer Science",
  "bio": "Junior in CS, into systems and teaching.",
  "graduationDate": "2027-05",
  "linkedinUrl": "https://www.linkedin.com/in/dnguyen",
  "githubUrl": "https://github.com/dnguyen",
  "shareToken": "3c9a…"
}
```

- `role` is one of `student`, `professor`, `ta`, `uca`, `other`.
- `firstName` is the first word of `fullName`, or the part of the email before `@` if there's no name.
- `graduationDate` is a month, `YYYY-MM` (what `<input type="month">` uses). Show it as e.g. "May 2027".
- `shareToken` makes the share link. Build the page URL in the frontend from it, e.g. `${location.origin}/p/${shareToken}`, and have that page call `GET /api/profiles/public/{shareToken}`. Every student always has one; it never changes.
- `fullName`, `avatarUrl`, `major`, `bio`, `graduationDate`, `linkedinUrl` and `githubUrl` can be `null`.

## PATCH /api/profiles/me

Changes the signed-in user's profile. Send only the fields being changed; `null` or `""` clears one. Name, email and photo come from the Google account and can't be changed here.

In the frontend: `apiFetch<Profile>("/api/profiles/me", { method: "PATCH", body: JSON.stringify(changes) })`.

Body (every field optional):
```json
{
  "major": "Computer Science",
  "bio": "Junior in CS, into systems and teaching.",
  "graduationDate": "2027-05",
  "linkedinUrl": "linkedin.com/in/dnguyen",
  "githubUrl": "https://github.com/dnguyen"
}
```

- `major`: up to 100 characters. `bio`: up to 500. Both are trimmed.
- `graduationDate`: `YYYY-MM`.
- `linkedinUrl` must be on `linkedin.com` and `githubUrl` on `github.com`, with a path after the domain. `https://` is added if it's missing, and a trailing `/` is dropped, so `linkedin.com/in/dnguyen/` is saved as `https://linkedin.com/in/dnguyen`.

Response: the updated profile, same shape as `GET /api/profiles/me`.

Errors:
- 400 `Enter a LinkedIn link, like https://linkedin.com/your-name.` (or the GitHub one) for a link to another site. Show `detail` as-is.
- 422 if a field is too long or `graduationDate` isn't `YYYY-MM`

## Settings

`GET /api/profiles/me/settings` returns the caller's appearance and email notification preference:

```json
{ "theme": "light", "emailNotifications": true }
```

`PATCH /api/profiles/me/settings` accepts either setting or both and returns the saved settings:

```json
{ "emailNotifications": false }
```

- `theme` is `light` or `dark`.
- `emailNotifications` is a boolean stored on the signed-in user's profile. Students can turn off the email sent when a professor confirms their moment; professors can turn off the email sent when a student asks them to vouch for a moment. Defaults to on. Professor access decision emails and admin alerts are always sent.
- Empty updates or invalid values return 422. Missing profile settings migrations return 503.

## GET /api/profiles/students/{email}

A student's profile and confirmed moments, for a professor that student has asked to vouch for at least one moment (any status). It shows everything the public page shows, plus the student's email. Used by the professor's student page, `/professor/students/{email}`.

In the frontend: `useStudentProfile(email)` in `lib/student-profiles.ts`.

Response, shaped like `StudentProfile` in `frontend/lib/types.ts`:
```json
{
  "fullName": "Dat Nguyen",
  "email": "dnguyen@umass.edu",
  "avatarUrl": "https://lh3.googleusercontent.com/…",
  "major": "Computer Science",
  "bio": "Junior in CS, into systems and teaching.",
  "graduationDate": "2027-05",
  "linkedinUrl": "https://www.linkedin.com/in/dnguyen",
  "githubUrl": "https://github.com/dnguyen",
  "moments": [
    {
      "id": "9b2e…",
      "title": "Final Project Presentation",
      "type": "presentation",
      "courseCode": "CS 320",
      "date": "2026-10-07",
      "description": "Presented our auth design.",
      "professorName": "Marius Minea"
    }
  ]
}
```

- The email is matched case-insensitively.
- `moments` is the same list as on the public page: every moment a professor confirmed (from any professor, not just the caller), newest first, without emails. `[]` if none.
- Empty fields are left out, as on the public page. `shareToken` is never included.
- `fullName` falls back to the part of the email before `@`.

Errors:
- 404 `Student not found` if no student has that email, **or** they've never sent the caller a moment. Both give the same answer, so this can't be used to find out who has an account.

## GET /api/profiles/public/{shareToken}

A student's read-only page. **No sign-in needed**: anyone with the link can see it. Call it without a token (plain `fetch`, or `apiFetch`, which only adds a token if someone is signed in).

It shows the student's profile and the moments a professor has confirmed, newest first. Emails, pending and declined moments, comments and attachments are never included.

Response, shaped like `PublicProfile` in `frontend/lib/types.ts`:
```json
{
  "fullName": "Dat Nguyen",
  "avatarUrl": "https://lh3.googleusercontent.com/…",
  "major": "Computer Science",
  "bio": "Junior in CS, into systems and teaching.",
  "graduationDate": "2027-05",
  "linkedinUrl": "https://www.linkedin.com/in/dnguyen",
  "githubUrl": "https://github.com/dnguyen",
  "moments": [
    {
      "id": "9b2e…",
      "title": "Final Project Presentation",
      "type": "presentation",
      "courseCode": "CS 320",
      "date": "2026-10-07",
      "description": "Presented our auth design.",
      "professorName": "Marius Minea"
    }
  ]
}
```

- Empty fields are left out (`avatarUrl`, `major`, `bio`, `graduationDate`, `linkedinUrl`, `githubUrl`, and a moment's `description`).
- `fullName` and `professorName` fall back to the part of the email before `@`. `professorName` is left out only if the professor's account was deleted.
- `moments` is `[]` if none are confirmed yet.

Errors:
- 404 `Profile not found` if no student has that token (including professors' tokens)
- 422 if the token isn't a UUID
