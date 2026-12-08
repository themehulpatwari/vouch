"""Profiles: the signed-in user's own profile, and the read-only page a student shares.

Other routers depend on get_current_profile.
"""

from typing import Annotated, Literal
from urllib.parse import urlsplit
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field, StringConstraints
from supabase import Client

from db import get_db
from roles import is_student
from routes.auth import get_current_user
from schemas import CamelModel

router = APIRouter(prefix="/api/profiles", tags=["profiles"])

# "2027-05" (what <input type="month"> gives). Stored as 2027-05-01.
GraduationMonth = Annotated[str, StringConstraints(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")]

# What the public page reads. email is only the fallback for a missing name, never sent;
# role is only checked (roles.is_student).
PUBLIC_COLUMNS = "id, role, full_name, email, avatar_url, major, bio, graduation_date, linkedin_url, github_url"


class Profile(CamelModel):
    id: str
    role: str
    email: str
    full_name: str | None
    first_name: str
    avatar_url: str | None
    major: str | None
    bio: str | None
    graduation_date: str | None
    linkedin_url: str | None
    github_url: str | None
    # The public page is /api/profiles/public/{share_token}
    share_token: str


class ProfileEdit(CamelModel):
    """Only the fields being changed are sent. null or "" clears a field."""

    major: str | None = Field(default=None, max_length=100)
    bio: str | None = Field(default=None, max_length=500)
    graduation_date: GraduationMonth | None = None
    linkedin_url: str | None = Field(default=None, max_length=200)
    github_url: str | None = Field(default=None, max_length=200)


class PublicMoment(CamelModel):
    id: str
    title: str
    type: str
    course_code: str
    date: str
    description: str | None = None
    # None only if the professor's account was deleted
    professor_name: str | None = None


class StudentProfile(CamelModel):
    """A student's profile as a professor they've been asked to vouch for sees it."""

    full_name: str
    email: str
    avatar_url: str | None = None
    major: str | None = None
    bio: str | None = None
    graduation_date: str | None = None
    linkedin_url: str | None = None
    github_url: str | None = None
    # Same as the public page: only confirmed moments, from every professor
    moments: list[PublicMoment]


class PublicProfile(CamelModel):
    full_name: str
    avatar_url: str | None = None
    major: str | None = None
    bio: str | None = None
    graduation_date: str | None = None
    linkedin_url: str | None = None
    github_url: str | None = None
    moments: list[PublicMoment]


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


def display_name(person: dict) -> str:
    """Their name, or the part of their email before the @ if they have none."""
    return person.get("full_name") or person["email"].split("@")[0]


def graduation_month(value: str | None) -> str | None:
    """'2027-05-01' (the column) -> '2027-05' (what the API sends and accepts)."""
    return value[:7] if value else None


def confirmed_moments(db: Client, student_id: str) -> list[dict]:
    """A student's moments that professors confirmed, newest first, without emails.

    Both the public page and the professor's view of a student show these.
    """
    rows = (
        db.table("moments")
        .select("id, title, type, occurred_on, description, course:courses(code), "
                "voucher:profiles!voucher_id(full_name, email)")
        .eq("student_id", student_id)
        .eq("status", "confirmed")
        .order("occurred_on", desc=True)
        .order("created_at", desc=True)
        .execute()
        .data
    )
    return [
        {
            "id": m["id"],
            "title": m["title"],
            "type": m["type"],
            "course_code": m["course"]["code"],
            "date": m["occurred_on"],
            "description": m.get("description"),
            "professor_name": display_name(m["voucher"]) if m.get("voucher") else None,
        }
        for m in rows
    ]


def to_profile(row: dict) -> dict:
    return {
        **row,
        "first_name": first_name(row),
        "graduation_date": graduation_month(row.get("graduation_date")),
        "share_token": str(row["share_token"]),
    }


def clean_link(value: str | None, site: str, label: str) -> str | None:
    """Normalize a LinkedIn or GitHub link, or None to clear it.

    'linkedin.com/in/dat' and 'http://www.linkedin.com/in/dat/' both become
    'https://www.linkedin.com/in/dat'. Raises 400 (shown as-is by the frontend) if
    the link is for another site or has no path.
    """
    value = (value or "").strip()
    if not value:
        return None
    if "://" not in value:
        value = f"https://{value}"
    parts = urlsplit(value)
    host = (parts.hostname or "").lower()
    path = parts.path.rstrip("/")
    if parts.scheme not in ("http", "https") or host not in (site, f"www.{site}") or not path:
        raise HTTPException(400, f"Enter a {label} link, like https://{site}/your-name.")
    return f"https://{host}{path}"


@router.get("/me", response_model=Profile)
def get_my_profile(profile: dict = Depends(get_current_profile)):
    return to_profile(profile)


@router.patch("/me", response_model=Profile)
def edit_my_profile(
    body: ProfileEdit,
    profile: dict = Depends(get_current_profile),
    db: Client = Depends(get_db),
):
    """Change the caller's bio, major, graduation month or links."""
    sent = body.model_dump(exclude_unset=True)
    changes = {}
    for column in ("major", "bio"):
        if column in sent:
            changes[column] = (sent[column] or "").strip() or None
    if "graduation_date" in sent:
        changes["graduation_date"] = f"{body.graduation_date}-01" if body.graduation_date else None
    if "linkedin_url" in sent:
        changes["linkedin_url"] = clean_link(body.linkedin_url, "linkedin.com", "LinkedIn")
    if "github_url" in sent:
        changes["github_url"] = clean_link(body.github_url, "github.com", "GitHub")

    if not changes:
        return to_profile(profile)
    row = db.table("profiles").update(changes).eq("id", profile["id"]).execute().data[0]
    return to_profile(row)


class Settings(CamelModel):
    theme: Literal["light", "dark"]
    email_notifications: bool


class SettingsEdit(CamelModel):
    theme: Literal["light", "dark"] | None = None
    email_notifications: bool | None = None


def get_settings_profile(profile: dict = Depends(get_current_profile)) -> dict:
    if "theme" not in profile or "email_notifications" not in profile:
        raise HTTPException(503, "Settings are unavailable until the profile settings migrations are applied.")
    return profile


@router.get("/me/settings", response_model=Settings)
def get_my_settings(profile: dict = Depends(get_settings_profile)):
    return {"theme": profile["theme"], "email_notifications": profile["email_notifications"]}


@router.patch("/me/settings", response_model=Settings)
def update_my_settings(
    body: SettingsEdit,
    profile: dict = Depends(get_settings_profile),
    db: Client = Depends(get_db),
):
    changes = body.model_dump(exclude_unset=True)
    if not changes or any(value is None for value in changes.values()):
        raise HTTPException(422, "Provide at least one setting with a valid value.")
    row = db.table("profiles").update(changes).eq("id", profile["id"]).execute().data[0]
    return {"theme": row["theme"], "email_notifications": row["email_notifications"]}


@router.get("/students/{email}", response_model=StudentProfile, response_model_exclude_none=True)
def get_student_profile(
    email: str,
    profile: dict = Depends(get_current_profile),
    db: Client = Depends(get_db),
):
    """A student's profile and confirmed moments (what the public page shows, plus their
    email), for a professor that student has asked to vouch for a moment.

    Anyone else gets the same 404 as for an unknown email, so this can't be used to
    check who has an account.
    """
    rows = (
        db.table("profiles")
        .select(PUBLIC_COLUMNS)
        .eq("email", email.strip().lower())
        .execute()
        .data
    )
    if not rows or not is_student(rows[0]):
        raise HTTPException(404, "Student not found")
    student = rows[0]

    asked = (
        db.table("moments")
        .select("id")
        .eq("student_id", student["id"])
        .eq("voucher_id", profile["id"])
        .limit(1)
        .execute()
        .data
    )
    if not asked:
        raise HTTPException(404, "Student not found")

    return {
        **student,
        "full_name": display_name(student),
        "graduation_date": graduation_month(student.get("graduation_date")),
        "moments": confirmed_moments(db, student["id"]),
    }


@router.get("/public/{share_token}", response_model=PublicProfile, response_model_exclude_none=True)
def get_public_profile(share_token: UUID, db: Client = Depends(get_db)):
    """A student's read-only page: no sign-in needed, anyone with the link can see it.

    Shows their profile and the moments professors have confirmed. Emails, pending
    and declined moments, comments and attachments stay private.
    """
    rows = (
        db.table("profiles")
        .select(PUBLIC_COLUMNS)
        .eq("share_token", str(share_token))
        .execute()
        .data
    )
    if not rows or not is_student(rows[0]):
        raise HTTPException(404, "Profile not found")
    student = rows[0]

    return {
        "full_name": display_name(student),
        "avatar_url": student.get("avatar_url"),
        "major": student.get("major"),
        "bio": student.get("bio"),
        "graduation_date": graduation_month(student.get("graduation_date")),
        "linkedin_url": student.get("linkedin_url"),
        "github_url": student.get("github_url"),
        "moments": confirmed_moments(db, student["id"]),
    }
