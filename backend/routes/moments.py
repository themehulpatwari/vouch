"""Moments (vouch requests): a student logs one and asks a professor to confirm it.

Responses match MomentRecord in frontend/lib/types.ts, and each endpoint stands in for
one function in frontend/lib/data/moments.ts.
"""

from datetime import date, datetime, timezone
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status, BackgroundTasks
from pydantic import AfterValidator, Field, model_validator
from pydantic.alias_generators import to_camel
from supabase import Client

from db import get_db
from roles import is_professor
from routes.auth import UNIVERSITY_EMAIL_DOMAIN
from routes.courses import find_or_create_course
from routes.profiles import display_name, get_current_profile
from schemas import CamelModel, NonEmptyStr
from emails import notify_professor_of_moment_request, notify_students_of_vouch

router = APIRouter(prefix="/api/moments", tags=["moments"])

MomentType = Literal["presentation", "discussion", "grade", "meeting", "tutoring"]

MAX_LINKS = 5


def check_link(value: str) -> str:
    """A supporting link the professor can open: a full http(s) URL, at most 2048 characters."""
    value = value.strip()
    if not value.lower().startswith(("http://", "https://")) or len(value) > 2048 or any(c.isspace() for c in value):
        raise ValueError("Use a full http:// or https:// link (up to 2,048 characters).")
    return value


Links = Annotated[list[Annotated[str, AfterValidator(check_link)]], Field(max_length=MAX_LINKS)]

# moments links to profiles twice, so each join names the column it follows
MOMENT_COLUMNS = (
    "id, title, type, occurred_on, status, description, links, "
    "course:courses(code), "
    "student:profiles!student_id(full_name, email, email_notifications), "
    "voucher:profiles!voucher_id(full_name, email, email_notifications), "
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
    links: list[str] = []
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
    links: Links = []


# Module-level alias: inside MomentEdit, the field named "date" would shadow the type
OptionalDate = date | None


class MomentEdit(CamelModel):
    """A student's edit: only the fields being changed are sent. Same limits as NewMoment."""

    title: Annotated[NonEmptyStr, Field(max_length=120)] | None = None
    type: MomentType | None = None
    course_code: Annotated[NonEmptyStr, Field(max_length=20)] | None = None
    date: OptionalDate = None
    # null or "" clears the description
    description: str | None = Field(default=None, max_length=1000)
    professor_email: NonEmptyStr | None = None
    # The whole new list; [] removes them all
    links: Links | None = None

    @model_validator(mode="after")
    def only_description_can_be_cleared(self):
        for name in self.model_fields_set - {"description"}:
            if getattr(self, name) is None:
                raise ValueError(f"{to_camel(name)} can't be null")
        return self


class StatusChange(CamelModel):
    status: Literal["pending", "confirmed", "declined"]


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
        "links": row.get("links") or [],
        "student_name": display_name(row["student"]),
        "student_email": row["student"]["email"],
        "student_email_notifications": row["student"].get("email_notifications", True),
        "professor_name": display_name(voucher) if voucher else None,
        "professor_email": voucher["email"] if voucher else None,
        "professor_email_notifications": voucher.get("email_notifications", True) if voucher else False,
        # comments:moment_comments(count) comes back as [{"count": n}]
        "comment_count": (row.get("comments") or [{"count": 0}])[0]["count"],
    }


def get_record(db: Client, moment_id: str) -> dict:
    rows = db.table("moments").select(MOMENT_COLUMNS).eq("id", moment_id).execute().data
    if not rows:
        raise HTTPException(404, "Moment not found")
    return to_record(rows[0])


def find_professor_id(db: Client, email: str) -> str:
    """Profile id of the approved professor with this university email.

    Raises 400 with a message the frontend shows as-is if the email is on another
    domain, or no professor has it.
    """
    email = email.lower()
    if email.rpartition("@")[2] != UNIVERSITY_EMAIL_DOMAIN:
        raise HTTPException(400, f"Use the professor's @{UNIVERSITY_EMAIL_DOMAIN} email.")

    rows = db.table("profiles").select("id, role, email").eq("email", email).execute().data
    professors = [row for row in rows if is_professor(row)]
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
    background_tasks: BackgroundTasks,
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
                "links": body.links,
                "occurred_on": body.date.isoformat(),
                "status": "pending",
            }
        )
        .execute()
        .data[0]
    )
    record = get_record(db, row["id"])
    # The professor's settings page switch turns these off
    if record["professor_email_notifications"]:
        background_tasks.add_task(notify_professor_of_moment_request, record)
    return record


@router.patch("/{moment_id}/status", response_model=MomentRecord, response_model_exclude_none=True)
def set_moment_status(
    moment_id: UUID,
    body: StatusChange,
    background_tasks: BackgroundTasks,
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
    record = get_record(db, rows[0]["id"])
    if body.status == "confirmed" and record.get("student_email_notifications", True):
        background_tasks.add_task(notify_students_of_vouch, record)
    return record


@router.patch("/{moment_id}", response_model=MomentRecord, response_model_exclude_none=True)
def edit_moment(
    moment_id: UUID,
    body: MomentEdit,
    profile: dict = Depends(get_current_profile),
    db: Client = Depends(get_db),
):
    """The student who logged a moment edits it. A pending moment stays pending. A
    confirmed or declined one goes back to pending, so the professor reviews the new version."""
    # Filtering by student_id means only that student can edit it. Anyone else gets
    # the same 404 as a missing id, so moment ids can't be probed.
    rows = (
        db.table("moments")
        .select("id, course_id, voucher_id, type, title, description, links, occurred_on, status")
        .eq("id", str(moment_id))
        .eq("student_id", profile["id"])
        .execute()
        .data
    )
    if not rows:
        raise HTTPException(404, "Moment not found")
    current = rows[0]

    sent = body.model_dump(exclude_unset=True)
    new = {}
    if "title" in sent:
        new["title"] = body.title
    if "type" in sent:
        new["type"] = body.type
    if "date" in sent:
        new["occurred_on"] = body.date.isoformat()
    if "description" in sent:
        new["description"] = (body.description or "").strip() or None
    if "course_code" in sent:
        day = body.date or date.fromisoformat(current["occurred_on"])
        new["course_id"] = find_or_create_course(db, profile["id"], body.course_code, day)
    if "professor_email" in sent:
        new["voucher_id"] = find_professor_id(db, body.professor_email)
    if "links" in sent:
        new["links"] = body.links

    # Only real changes count, so saving the form unchanged doesn't undo a confirmation
    changes = {column: value for column, value in new.items() if value != current[column]}
    if not changes:
        return get_record(db, current["id"])

    # The professor approved (or declined) the old version, not this one
    if current["status"] != "pending":
        changes["status"] = "pending"
        changes["confirmed_at"] = None

    db.table("moments").update(changes).eq("id", current["id"]).eq("student_id", profile["id"]).execute()
    return get_record(db, current["id"])


@router.delete("/{moment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_moment(
    moment_id: UUID,
    profile: dict = Depends(get_current_profile),
    db: Client = Depends(get_db),
):
    """Permanently delete a moment that the caller logged."""
    rows = (
        db.table("moments")
        .delete()
        .eq("id", str(moment_id))
        .eq("student_id", profile["id"])
        .execute()
        .data
    )
    if not rows:
        raise HTTPException(404, "Moment not found")
