# Profiles

Docs for `routes/profiles.py`. The signed-in user's profile.

Every `/api/...` endpoint that needs a user requires an `Authorization: Bearer <supabase access token>` header. The first such request from a new user creates their profile with role `student`. The profile id is the Supabase user id, so logging out and back in with the same Google account returns the same profile and data.

## GET /api/profiles/me

Returns the signed-in user's profile, creating it if this is their first request.

Response:
```json
{
  "id": "6f1c...",
  "role": "student",
  "email": "dnguyen@umass.edu",
  "fullName": "Dat Nguyen",
  "firstName": "Dat",
  "avatarUrl": "https://lh3.googleusercontent.com/...",
  "major": null,
  "gradYear": null
}
```

`firstName` is the first word of `fullName`, or the part of the email before the `@` if there is no name.

Errors: 401 if the header is missing or the token is invalid or expired, 403 if the email isn't a university address.
