"""The signed-in user's profile. Other routers depend on get_current_profile."""

from fastapi import APIRouter, Depends
from supabase import Client

from db import get_db
from routes.auth import get_current_user
from schemas import CamelModel

router = APIRouter(prefix="/api/profiles", tags=["profiles"])


class Profile(CamelModel):
    id: str
    role: str
    email: str
    full_name: str | None
    first_name: str
    avatar_url: str | None
    major: str | None
    grad_year: int | None


def get_current_profile(
    user: dict = Depends(get_current_user),
    db: Client = Depends(get_db),
) -> dict:
    """Return the signed-in user's profile row, creating it if it is missing.

    The database creates a profile when someone signs up (handle_new_user trigger).
    This covers accounts made before that trigger existed.

    The profile id is the Supabase user id, so the same Google account always
    gets the same profile, and the same data, after logging out and back in.
    """
    rows = db.table("profiles").select("*").eq("id", user["id"]).execute().data
    if rows:
        return rows[0]

    # Leave role out so the database default ('student') applies.
    # ignore_duplicates keeps two first requests at once from failing.
    db.table("profiles").upsert(
        {
            "id": user["id"],
            "email": user["email"],
            "full_name": user.get("name"),
            "avatar_url": user.get("avatar_url"),
        },
        on_conflict="id",
        ignore_duplicates=True,
    ).execute()
    return db.table("profiles").select("*").eq("id", user["id"]).single().execute().data


def first_name(profile: dict) -> str:
    """'Dat Nguyen' -> 'Dat'. Falls back to the part of the email before the @."""
    full_name = (profile.get("full_name") or "").strip()
    if full_name:
        return full_name.split()[0]
    return profile["email"].split("@")[0]


@router.get("/me", response_model=Profile)
def get_my_profile(profile: dict = Depends(get_current_profile)):
    return {**profile, "first_name": first_name(profile)}
