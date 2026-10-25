import os

import httpx
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

load_dotenv()

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_KEY"]
UNIVERSITY_EMAIL_DOMAIN = os.environ[
    "UNIVERSITY_EMAIL_DOMAIN"
].lower().lstrip("@")

router = APIRouter(prefix="/auth", tags=["Authentication"])
bearer_scheme = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
):
    """Validate the Supabase access token and enforce the email domain."""
    access_token = credentials.credentials

    async with httpx.AsyncClient(timeout=10) as client:
        try:
            response = await client.get(
                f"{SUPABASE_URL}/auth/v1/user",
                headers={
                    "apikey": SUPABASE_KEY,
                    "Authorization": f"Bearer {access_token}",
                },
            )
        except httpx.RequestError:
            raise HTTPException(
                status_code=503,
                detail="Authentication service is unavailable",
            )

    if response.status_code != 200:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token",
        )

    user = response.json()
    email = (user.get("email") or "").strip().lower()
    domain = email.rpartition("@")[2]

    if not email or domain != UNIVERSITY_EMAIL_DOMAIN:
        raise HTTPException(
            status_code=403,
            detail="A university email address is required",
        )

    # Google puts the profile in user_metadata; fall back to the email's local part
    metadata = user.get("user_metadata") or {}
    name = metadata.get("full_name") or metadata.get("name") or email.partition("@")[0]

    return {
        "id": user["id"],
        "email": email,
        "name": name,
        "avatar_url": metadata.get("avatar_url") or metadata.get("picture"),
    }


@router.get("/me")
async def get_me(user: dict = Depends(get_current_user)):
    """Return the currently authenticated university user."""
    return {"user": user}