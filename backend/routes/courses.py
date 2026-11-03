"""Courses the signed-in student has added."""

from datetime import date

from fastapi import APIRouter, Depends, status
from supabase import Client

from db import get_db
from routes.profiles import get_current_profile
from schemas import CamelModel, NonEmptyStr

router = APIRouter(prefix="/api/courses", tags=["courses"])

# moments links to profiles twice (student_id and voucher_id), so the voucher
# join names the column it follows
COURSE_COLUMNS = (
    "id, code, name, term, "
    "moments(voucher:profiles!voucher_id(full_name, email, avatar_url)), "
    "course_vouchers(voucher:profiles(full_name, email, avatar_url))"
)


class Voucher(CamelModel):
    name: str
    src: str | None = None


class StudentCourse(CamelModel):
    id: str
    code: str
    name: str
    term: str
    moment_count: int
    vouchers: list[Voucher]


class NewCourse(CamelModel):
    code: NonEmptyStr
    name: NonEmptyStr
    term: NonEmptyStr


def to_student_course(row: dict) -> dict:
    """Shape a courses row (with its joins) like StudentCourse in frontend/lib/types.ts."""
    moments = row.get("moments") or []
    linked = [m["voucher"] for m in moments] + [cv["voucher"] for cv in row.get("course_vouchers") or []]

    # A professor who vouched for several moments should appear once
    vouchers = {}
    for v in linked:
        if v:
            name = v.get("full_name") or v["email"].split("@")[0]
            vouchers.setdefault(name, {"name": name, "src": v.get("avatar_url")})

    return {
        "id": row["id"],
        "code": row["code"],
        "name": row["name"],
        "term": row["term"],
        "moment_count": len(moments),
        "vouchers": list(vouchers.values()),
    }


def list_courses(db: Client, student_id: str) -> list[dict]:
    """All of a student's courses, oldest first."""
    rows = (
        db.table("courses")
        .select(COURSE_COLUMNS)
        .eq("student_id", student_id)
        .order("created_at")
        .execute()
        .data
    )
    return [to_student_course(row) for row in rows]


def term_for(day: date) -> str:
    """2026-10-07 -> 'Fall 2026'. Jan-May is Spring, Jun-Aug is Summer."""
    season = "Spring" if day.month <= 5 else "Summer" if day.month <= 8 else "Fall"
    return f"{season} {day.year}"


def find_or_create_course(db: Client, student_id: str, code: str, day: date) -> str:
    """Id of the student's course with this code, adding it if it's new.

    The Log a Moment form only asks for the code, so "cs  320" matches "CS 320", and
    a new course uses the code as its name and the moment's date for its term.
    """
    code = " ".join(code.split()).upper()
    rows = db.table("courses").select("id, code").eq("student_id", student_id).execute().data
    for row in rows:
        if " ".join(row["code"].split()).upper() == code:
            return row["id"]

    new = {"student_id": student_id, "code": code, "name": code, "term": term_for(day)}
    return db.table("courses").insert(new).execute().data[0]["id"]


@router.get("", response_model=list[StudentCourse])
def get_my_courses(
    profile: dict = Depends(get_current_profile),
    db: Client = Depends(get_db),
):
    return list_courses(db, profile["id"])


@router.post("", response_model=StudentCourse, status_code=status.HTTP_201_CREATED)
def add_course(
    body: NewCourse,
    profile: dict = Depends(get_current_profile),
    db: Client = Depends(get_db),
):
    row = (
        db.table("courses")
        .insert({**body.model_dump(), "student_id": profile["id"]})
        .execute()
        .data[0]
    )
    return to_student_course(row)
