# Courses

Docs for `routes/courses.py`. Courses the signed-in student has added. Both endpoints need the `Authorization: Bearer <token>` header (see `docs/profiles.md`).

A student only ever sees their own courses.

## GET /api/courses

Lists the student's courses, oldest first. Matches `StudentCourse` in `frontend/lib/types.ts`.

Response:
```json
[
  {
    "id": "b2a1...",
    "code": "CS 320",
    "name": "Software Engineering",
    "term": "Fall 2026",
    "momentCount": 5,
    "vouchers": [{ "name": "Marius", "src": "https://..." }]
  }
]
```

`momentCount` is the number of vouches the student logged in the course. `vouchers` lists everyone who was asked to confirm one of them (or was invited to the course), each person once. `src` is their avatar URL, or `null`.

Errors: 401 if the token is missing or invalid.

## POST /api/courses

Adds a course for the student.

Request:
```json
{ "code": "CS 320", "name": "Software Engineering", "term": "Fall 2026" }
```

Response (201): the new course, with `"momentCount": 0` and `"vouchers": []`.

Errors: 401 if the token is missing or invalid, 422 if a field is missing or blank.
