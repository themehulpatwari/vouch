"""Recent notifications for the bell: vouch requests a professor received, and the
student's moments that were confirmed or declined.

There's no notifications table: each one is built from the moment it's about. There are
no unread counts either; the bell just lists what's recent.

Docs: docs/notifications.md
"""

from typing import Literal

from fastapi import APIRouter, Depends
from supabase import Client

from db import get_db
from roles import is_dual_role
from routes.profiles import display_name, get_current_profile
from schemas import CamelModel

router = APIRouter(prefix="/api/notifications", tags=["notifications"])

MAX_NOTIFICATIONS = 50

# moments links to profiles twice, so each join names the column it follows
REQUEST_COLUMNS = "id, title, created_at, course:courses(code), student:profiles!student_id(full_name, email)"
RESULT_COLUMNS = (
    "id, title, status, confirmed_at, created_at, voucher_id, "
    "course:courses(code), "
    "voucher:profiles!voucher_id(full_name, email), "
    "comments:moment_comments(body, created_at, author_id)"
)


class NotificationRecord(CamelModel):
    id: str
    kind: Literal["request", "confirmed", "declined"]
    moment_id: str
    moment_title: str
    course_code: str
    # The other person. None only if their account was deleted
    name: str | None = None
    message: str
    # None only for a declined moment the professor never commented on (no decline time is stored)
    date: str | None = None
    # Declined only: the professor's latest comment on the moment
    comment: str | None = None


def notification(kind: str, row: dict, person: dict | None, message: str, **extra) -> dict:
    return {
        "id": f"{kind}:{row['id']}",
        "kind": kind,
        "moment_id": row["id"],
        "moment_title": row["title"],
        "course_code": row["course"]["code"],
        "name": display_name(person) if person else None,
        "message": message,
        **extra,
    }


def request_notifications(db: Client, profile: dict) -> list[dict]:
    """One per vouch request sent to this professor, newest first, whatever its status now."""
    rows = (
        db.table("moments")
        .select(REQUEST_COLUMNS)
        .eq("voucher_id", profile["id"])
        .order("created_at", desc=True)
        .limit(MAX_NOTIFICATIONS)
        .execute()
        .data
    )
    notifications = []
    for row in rows:
        student = row.get("student")
        who = display_name(student) if student else "A student"
        message = f"{who} requested a vouch for {row['title']}."
        notifications.append(notification("request", row, student, message, date=row["created_at"]))
    return notifications


def student_notifications(db: Client, profile: dict) -> list[dict]:
    """One per moment of this student's that was confirmed or declined, newest first."""
    rows = (
        db.table("moments")
        .select(RESULT_COLUMNS)
        .eq("student_id", profile["id"])
        .in_("status", ["confirmed", "declined"])
        .execute()
        .data
    )
    dated = []
    for row in rows:
        professor = row.get("voucher")
        who = display_name(professor) if professor else "Your professor"
        if row["status"] == "confirmed":
            date = row.get("confirmed_at") or row["created_at"]
            item = notification("confirmed", row, professor, f"{who} confirmed {row['title']}.", date=date)
            sort_key = date
        else:
            # No decline time is stored, so the professor's latest comment stands in for it
            professor_comments = [
                c for c in row.get("comments") or [] if row["voucher_id"] and c["author_id"] == row["voucher_id"]
            ]
            latest = max(professor_comments, key=lambda c: c["created_at"], default=None)
            item = notification(
                "declined",
                row,
                professor,
                f"{who} declined {row['title']}.",
                date=latest["created_at"] if latest else None,
                comment=latest["body"] if latest else None,
            )
            sort_key = latest["created_at"] if latest else row["created_at"]
        dated.append((sort_key, item))

    dated.sort(key=lambda pair: pair[0], reverse=True)
    return [item for _, item in dated[:MAX_NOTIFICATIONS]]


@router.get("", response_model=list[NotificationRecord], response_model_exclude_none=True)
def list_notifications(
    profile: dict = Depends(get_current_profile),
    db: Client = Depends(get_db),
):
    """The caller's recent notifications, newest first: requests they received if they're
    a professor, otherwise their moments that were confirmed or declined. A dual-role
    account (roles.py) gets both."""
    if is_dual_role(profile):
        both = request_notifications(db, profile) + student_notifications(db, profile)
        both.sort(key=lambda item: item.get("date") or "", reverse=True)
        return both[:MAX_NOTIFICATIONS]
    if profile["role"] == "professor":
        return request_notifications(db, profile)
    return student_notifications(db, profile)
