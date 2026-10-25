# Auth

Docs for `routes/auth.py`. Sign-in happens in the browser with Supabase Google OAuth; the backend only checks the token.

## Calling a protected endpoint

Send the Supabase access token from the browser session as a bearer token:

```
Authorization: Bearer <session.access_token>
```

In the frontend, `apiFetch()` in `frontend/lib/api.ts` does this for you.

Any endpoint can require a signed-in university user by depending on `get_current_user`:

```python
from routes.auth import get_current_user

@router.get("/mine")
async def mine(user: dict = Depends(get_current_user)):
    ...  # user is the same object /auth/me returns
```

## GET /auth/me

Returns the signed-in user. Requires a bearer token for an account on `UNIVERSITY_EMAIL_DOMAIN`.

Response:
```json
{
  "user": {
    "id": "6f1c…",
    "email": "dat@umass.edu",
    "name": "Dat Nguyen",
    "avatar_url": "https://lh3.googleusercontent.com/…"
  }
}
```

`name` comes from the Google profile, or the part of the email before `@` if Google has none. `avatar_url` can be `null`.

Errors:
- 401 `Not authenticated` if there's no bearer token
- 401 `Invalid or expired access token` if Supabase rejects the token
- 403 `A university email address is required` if the email is on another domain
- 503 if Supabase can't be reached
