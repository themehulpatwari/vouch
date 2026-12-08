"""Professor approval queue: professors request access, an admin approves or rejects.

Docs: docs/approvals.md
"""

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from postgrest.exceptions import APIError
from pydantic import BaseModel, Field
from supabase import Client

from db import get_db
from emails import (
    notify_admins_of_request,
    notify_professor_of_approval,
    notify_professor_of_rejection,
)
from routes.auth import UNIVERSITY_EMAIL_DOMAIN, get_current_user
from routes.profiles import get_current_profile
from roles import is_professor

router = APIRouter(prefix="/approvals", tags=["Professor approvals"])

# Postgres error code for a unique index violation
UNIQUE_VIOLATION = "23505"


class ApprovalRequest(BaseModel):
    # Limits match frontend/lib/professor-approval.ts
    full_name: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=3, max_length=254)
    department: str = Field(min_length=1, max_length=100)
    title: str = Field(min_length=1, max_length=100)
    reason: str = Field(min_length=1, max_length=1000)


def require_admin(profile: dict = Depends(get_current_profile)) -> dict:
    """Only profiles with is_admin = true (set by hand in Supabase) get through."""
    if not profile.get("is_admin"):
        raise HTTPException(status_code=403, detail="Admin access required")
    return profile


def latest_request(db: Client, email: str) -> dict | None:
    rows = (
        db.table("professor_approvals")
        .select("*")
        .eq("email", email.lower())
        .order("created_at", desc=True)
        .limit(1)
        .execute()
        .data
    )
    return rows[0] if rows else None


@router.post("", status_code=201)
def request_approval(
    body: ApprovalRequest, background_tasks: BackgroundTasks, db: Client = Depends(get_db)
):
    """Public: a professor asks for access. No sign-in needed. Emails the admins after responding."""
    email = body.email.strip().lower()
    if email.rpartition("@")[2] != UNIVERSITY_EMAIL_DOMAIN:
        raise HTTPException(status_code=403, detail="A university email address is required")

    profile = db.table("profiles").select("id,role,email").eq("email", email).execute().data
    if profile and is_professor(profile[0]):
        raise HTTPException(status_code=409, detail="Already approved as a professor")

    try:
        rows = (
            db.table("professor_approvals")
            .insert(
                {
                    "user_id": profile[0]["id"] if profile else None,
                    "email": email,
                    "full_name": body.full_name.strip(),
                    "department": body.department.strip(),
                    "title": body.title.strip(),
                    "reason": body.reason.strip(),
                }
            )
            .execute()
            .data
        )
    except APIError as error:
        # A second pending request for the same email hits the unique index
        if error.code == UNIQUE_VIOLATION:
            raise HTTPException(status_code=409, detail="A request already exists for this email")
        raise
    background_tasks.add_task(notify_admins_of_request, rows[0], db)
    return rows[0]


@router.get("/me")
def my_status(user: dict = Depends(get_current_user), db: Client = Depends(get_db)):
    """The signed-in user's most recent request."""
    return {"approval": latest_request(db, user["email"])}


@router.get("/status")
def verification_status(
    profile: dict = Depends(get_current_profile), db: Client = Depends(get_db)
):
    """Where the signed-in account stands, for /professor/verify
    (frontend/lib/professor-verification.ts).

    approved: the profile's role is professor (or it's in DUAL_ROLE_EMAILS). pending: their latest request is
    waiting for review. none: no request, or the last one was rejected, so they
    can send a new one.
    """
    if is_professor(profile):
        return {"status": "approved"}
    request = latest_request(db, profile["email"])
    if request and request["status"] == "pending":
        return {"status": "pending", "submittedAt": request["created_at"]}
    return {"status": "none"}


@router.get("/pending")
def list_pending(admin: dict = Depends(require_admin), db: Client = Depends(get_db)):
    """Admin: everyone waiting for review, oldest first."""
    rows = (
        db.table("professor_approvals")
        .select("*")
        .eq("status", "pending")
        .order("created_at")
        .execute()
        .data
    )
    for row in rows:
        row["username"] = row["email"].partition("@")[0]
    return {"pending": rows}


def _review(db: Client, approval_id: UUID, new_status: str, admin: dict) -> dict:
    # Only update rows still pending, so a request can't be reviewed twice
    rows = (
        db.table("professor_approvals")
        .update(
            {
                "status": new_status,
                "reviewed_by": admin["id"],
                "reviewed_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        .eq("id", str(approval_id))
        .eq("status", "pending")
        .execute()
        .data
    )
    if not rows:
        raise HTTPException(status_code=409, detail="Request not found or already reviewed")
    return rows[0]


@router.post("/{approval_id}/approve")
def approve(
    approval_id: UUID,
    background_tasks: BackgroundTasks,
    admin: dict = Depends(require_admin),
    db: Client = Depends(get_db),
):
    approval = _review(db, approval_id, "approved", admin)
    # If they haven't signed in yet there's no profile to update. The
    # profiles_apply_professor_approval trigger makes them a professor when they first sign in.
    db.table("profiles").update({"role": "professor"}).eq("email", approval["email"]).execute()
    # Access decisions are always emailed. Pending applicants may not have a profile
    # yet, or may not have had a chance to manage their professor notification setting.
    background_tasks.add_task(notify_professor_of_approval, approval)
    return {"approval": approval}


@router.post("/{approval_id}/reject")
def reject(
    approval_id: UUID,
    background_tasks: BackgroundTasks,
    admin: dict = Depends(require_admin),
    db: Client = Depends(get_db),
):
    approval = _review(db, approval_id, "rejected", admin)
    # A pending applicant's setting must not suppress the decision they are waiting for.
    background_tasks.add_task(notify_professor_of_rejection, approval)
    return {"approval": approval}
