# Attachments

Docs for `routes/attachments.py`. A student can attach photos, short videos or PDFs to a moment so the professor remembers what it was, now or years later. Files are stored in the private `moment-attachments` Storage bucket; the database keeps only the path. Links to files are signed URLs that expire after an hour, so list the attachments again whenever a moment is shown and never save a `url`.

Every endpoint requires a bearer token (see `docs/auth.md`), so each can also return:
- 401 `Not authenticated` if there's no bearer token
- 401 `Invalid or expired access token` if Supabase rejects the token
- 403 `A university email address is required` if the email is on another domain
- 503 `Authentication service is unavailable` if Supabase can't be reached

Who can do what:
- The student who logged the moment can upload and delete, but only while it is `draft` or `pending`. Once the professor confirms or declines it, attachments are frozen. If the professor undoes it back to `pending`, they can be changed again.
- The student and the professor the moment was sent to can both list and view.

Each attachment is shaped like:

```json
{
  "id": "2f8c…",
  "fileName": "demo.png",
  "mimeType": "image/png",
  "sizeBytes": 183204,
  "createdAt": "2026-11-11T14:02:11+00:00",
  "url": "https://….supabase.co/storage/v1/object/sign/…"
}
```

## GET /api/moments/{id}/attachments

Lists the moment's attachments, oldest first, each with a fresh `url` that works for an hour. Returns `[]` if there are none.

Errors:
- 401, 403, 503: see above
- 404 `Moment not found` if there's no such moment or the caller is neither its student nor its professor (the same answer either way)
- 422 if `id` isn't a UUID

## POST /api/moments/{id}/attachments

Attaches a file. Send `multipart/form-data` with one field named `file`. Do not set the `Content-Type` header yourself; the browser adds it with the boundary. (`apiFetch` must not force `application/json` for this call.)

- Allowed: PNG, JPEG, MP4, PDF. The type is read from the file's contents, not its name.
- Up to 4 MB per file and 5 files per moment. The limit is low because Vercel, where the backend is deployed, rejects requests over 4.5 MB.

Response (201): the new attachment (shape above).

Errors:
- 400 `The file is empty.`
- 400 `A moment can have at most 5 attachments.`
- 401, 403, 503: see above
- 403 `Only the student who logged this moment can change its attachments.`
- 404 `Moment not found`
- 409 `Attachments can't change after the professor has responded.`
- 413 `The file is too large (4 MB max).`
- 415 `Only PNG, JPEG, MP4 and PDF files can be attached.`
- 422 if `id` isn't a UUID or there is no `file` field
- 500 / 502 if storing or saving failed; the upload is undone, so it is safe to retry

## DELETE /api/moments/{id}/attachments/{attachmentId}

Removes an attachment and its file. Response: 204 with no body.

Errors:
- 401, 403, 503: see above
- 403 and 409: same as upload
- 404 `Moment not found` or `Attachment not found`
- 422 if either id isn't a UUID