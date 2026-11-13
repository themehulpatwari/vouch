"""Moments (vouch requests): a student logs one and asks a professor to confirm it.

Responses match MomentRecord in frontend/lib/types.ts, and each endpoint stands in for
one function in frontend/lib/data/moments.ts.
"""

from datetime import date, datetime, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import Field
from supabase import Client

from db import get_db
from routes.auth import UNIVERSITY_EMAIL_DOMAIN
from routes.courses import find_or_create_course
from routes.profiles import get_current_profile
from schemas import CamelModel, NonEmptyStr

router = APIRouter(prefix="/api/moments", tags=["moments"])

MomentType = Literal["presentation", "discussion", "grade", "meeting", "tutoring"]

# moments links to profiles twice, so each join names the column it follows
MOMENT_COLUMNS = (
    "id, title, type, occurred_on, status, description, "
    "course:courses(code), "
    "student:profiles!student_id(full_name, email), "
    "voucher:profiles!voucher_id(full_name, email), "
    "comments:moment_comments(count)"
)


class MomentRecord(CamelModel):
    id: str
    title: str
    type: str
    course_code: str
    date: str
    status: str
    description: str | None = None
    student_name: str
    student_email: str
    # None only if the professor's account was deleted (voucher_id is set to null)
    professor_name: str | None = None
    professor_email: str | None = None
    comment_count: int = 0


class NewMoment(CamelModel):
    title: NonEmptyStr = Field(max_length=120)
    type: MomentType
    course_code: NonEmptyStr = Field(max_length=20)
    date: date
    description: str | None = Field(default=None, max_length=1000)
    professor_email: NonEmptyStr


class StatusChange(CamelModel):
    status: Literal["pending", "confirmed", "declined"]


def display_name(person: dict) -> str:
    """Their name, or the part of their email before the @ if they have none."""
    return person.get("full_name") or person["email"].split("@")[0]


def to_record(row: dict) -> dict:
    """Shape a moments row (with its joins) like MomentRecord."""
    voucher = row.get("voucher")
    return {
        "id": row["id"],
        "title": row["title"],
        "type": row["type"],
        "course_code": row["course"]["code"],
        "date": row["occurred_on"],
        "status": row["status"],
        "description": row.get("description"),
        "student_name": display_name(row["student"]),
        "student_email": row["student"]["email"],
        "professor_name": display_name(voucher) if voucher else None,
        "professor_email": voucher["email"] if voucher else None,
        # comments:moment_comments(count) comes back as [{"count": n}]
        "comment_count": (row.get("comments") or [{"count": 0}])[0]["count"],
    }


def get_record(db: Client, moment_id: str) -> dict:
    row = db.table("moments").select(MOMENT_COLUMNS).eq("id", moment_id).execute().data[0]
    return to_record(row)


def find_professor_id(db: Client, email: str) -> str:
    """Profile id of the approved professor with this university email.

    Raises 400 with a message the frontend shows as-is if the email is on another
    domain, or no professor has it.
    """
    email = email.lower()
    if email.rpartition("@")[2] != UNIVERSITY_EMAIL_DOMAIN:
        raise HTTPException(400, f"Use the professor's @{UNIVERSITY_EMAIL_DOMAIN} email.")

    professors = (
        db.table("profiles")
        .select("id")
        .eq("email", email)
        .eq("role", "professor")
        .execute()
        .data
    )
    if not professors:
        raise HTTPException(400, f"{email} isn't a professor on Vouch yet.")
    return professors[0]["id"]


@router.get("", response_model=list[MomentRecord], response_model_exclude_none=True)
def list_moments(
    as_: Literal["student", "professor"] = Query("student", alias="as"),
    profile: dict = Depends(get_current_profile),
    db: Client = Depends(get_db),
):
    """The caller's moments, newest first: the ones they logged (as=student), or
    the ones they were asked to confirm (as=professor)."""
    column = "student_id" if as_ == "student" else "voucher_id"
    rows = (
        db.table("moments")
        .select(MOMENT_COLUMNS)
        .eq(column, profile["id"])
        .order("occurred_on", desc=True)
        .order("created_at", desc=True)
        .execute()
        .data
    )
    return [to_record(row) for row in rows]


@router.post(
    "",
    response_model=MomentRecord,
    response_model_exclude_none=True,
    status_code=status.HTTP_201_CREATED,
)
def log_moment(
    body: NewMoment,
    profile: dict = Depends(get_current_profile),
    db: Client = Depends(get_db),
):
    """Log a moment and ask a professor to confirm it. It starts out pending."""
    voucher_id = find_professor_id(db, body.professor_email)
    course_id = find_or_create_course(db, profile["id"], body.course_code, body.date)
    row = (
        db.table("moments")
        .insert(
            {
                "student_id": profile["id"],
                "course_id": course_id,
                "voucher_id": voucher_id,
                "type": body.type,
                "title": body.title,
                "description": (body.description or "").strip() or None,
                "occurred_on": body.date.isoformat(),
                "status": "pending",
            }
        )
        .execute()
        .data[0]
    )
    return get_record(db, row["id"])


@router.patch("/{moment_id}/status", response_model=MomentRecord, response_model_exclude_none=True)
def set_moment_status(
    moment_id: UUID,
    body: StatusChange,
    profile: dict = Depends(get_current_profile),
    db: Client = Depends(get_db),
):
    """The professor asked to vouch confirms or declines a moment, or Undo sets it back to pending."""
    # Filtering by voucher_id means only that professor can change it. Anyone else
    # gets the same 404 as a missing id, so moment ids can't be probed.
    rows = (
        db.table("moments")
        .update(
            {
                "status": body.status,
                "confirmed_at": datetime.now(timezone.utc).isoformat() if body.status == "confirmed" else None,
            }
        )
        .eq("id", str(moment_id))
        .eq("voucher_id", profile["id"])
        .execute()
        .data
    )
    if not rows:
        raise HTTPException(404, "Moment not found")
    return get_record(db, rows[0]["id"])
