# Profiles

Docs for `routes/profiles.py`. The signed-in user's profile. Its id is the Supabase user id, so the same account gets the same profile, and the same data, every time it signs in.

The database creates a profile when someone signs up (the `handle_new_user` trigger). If an older account has none, the backend creates it on that account's first request. New profiles have role `student`.

For backend code: depend on `get_current_profile` to get the caller's `profiles` row in an endpoint (its id, `role`, `email`, `full_name`, ...):

```python
from routes.profiles import get_current_profile

@router.get("/mine")
def mine(profile: dict = Depends(get_current_profile)):
    ...  # filter every query by profile["id"]
```

## GET /api/profiles/me

Returns the signed-in user's profile. Requires a bearer token (see `docs/auth.md`).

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
  "major": null,
  "gradYear": null
}
```

- `role` is one of `student`, `professor`, `ta`, `uca`, `other`.
- `firstName` is the first word of `fullName`, or the part of the email before `@` if there's no name.
- `fullName`, `avatarUrl`, `major` and `gradYear` can be `null`.

Errors:
- 401 `Not authenticated` if there's no bearer token
- 401 `Invalid or expired access token` if Supabase rejects the token
- 403 `A university email address is required` if the email is on another domain
- 503 `Authentication service is unavailable` if Supabase can't be reached
