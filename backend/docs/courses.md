# Courses

Docs for `routes/courses.py`. The courses a student has added. A student only ever sees and changes their own.

Courses are also added automatically when a student logs a moment for a new course code (see `POST /api/moments` in `docs/moments.md`).

## GET /api/courses

Lists the signed-in student's courses, oldest first. Requires a bearer token (see `docs/auth.md`). Each course matches `StudentCourse` in `frontend/lib/types.ts`.

In the frontend: `apiFetch<StudentCourse[]>("/api/courses")`.

Response:
```json
[
  {
    "id": "b2a1…",
    "code": "CS 320",
    "name": "Software Engineering",
    "term": "Fall 2026",
    "momentCount": 5,
    "vouchers": [{ "name": "Marius Minea", "src": null }]
  }
]
```

- `momentCount` is how many moments the student logged in the course.
- `vouchers` lists each professor asked to confirm one of those moments, or invited to the course, once. `name` falls back to the part of the email before `@`, and `src` (their avatar URL) can be `null`.
- An empty array if the student has no courses.

Errors:
- 401 `Not authenticated` if there's no bearer token
- 401 `Invalid or expired access token` if Supabase rejects the token
- 403 `A university email address is required` if the email is on another domain
- 503 `Authentication service is unavailable` if Supabase can't be reached

## POST /api/courses

Adds a course for the signed-in student. Requires a bearer token (see `docs/auth.md`).

In the frontend: `apiFetch<StudentCourse>("/api/courses", { method: "POST", body: JSON.stringify(course) })`.

Request:
```json
{ "code": "CS 320", "name": "Software Engineering", "term": "Fall 2026" }
```

All three fields are required. Spaces around them are trimmed.

Response (201):
```json
{
  "id": "b2a1…",
  "code": "CS 320",
  "name": "Software Engineering",
  "term": "Fall 2026",
  "momentCount": 0,
  "vouchers": []
}
```

Errors:
- 401, 403, 503: the same as `GET /api/courses`
- 422 if a field is missing or blank. `detail` is then a list of field errors, not a string, so `apiFetch()` reports it as "Unprocessable Entity". Check the fields in the form before sending.
