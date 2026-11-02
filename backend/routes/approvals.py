"""Professor approval queue: professors request access, an admin approves or rejects."""

import os
from datetime import datetime, timezone
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from routes.auth import get_current_user

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_KEY = os.environ["SUPABASE_KEY"]  # must be the secret key
UNIVERSITY_EMAIL_DOMAIN = os.environ["UNIVERSITY_EMAIL_DOMAIN"].lower().lstrip("@")

router = APIRouter(prefix="/approvals", tags=["Professor approvals"])


class ApprovalRequest(BaseModel):
    # Limits match frontend/lib/professor-approval.ts
    full_name: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=3, max_length=254)
    department: str = Field(min_length=1, max_length=100)
    title: str = Field(min_length=1, max_length=100)
    reason: str = Field(min_length=1, max_length=1000)


async def _db(method: str, path: str, *, params=None, json=None) -> list:
    """Call Supabase's REST API with the backend's secret key."""
    headers = {
        "apikey": SUPABASE_KEY,
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }
    async with httpx.AsyncClient(timeout=10) as client:
        try:
            resp = await client.request(
                method,
                f"{SUPABASE_URL}/rest/v1/{path}",
                headers=headers,
                params=params,
                json=json,
            )
        except httpx.RequestError:
            raise HTTPException(status_code=503, detail="Database is unavailable")

    if resp.status_code == 409:
        raise HTTPException(status_code=409, detail="A request already exists for this email")
    if resp.status_code >= 400:
        raise HTTPException(status_code=502, detail="Database error")
    return resp.json() if resp.content else []


async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    rows = await _db(
        "GET", "profiles", params={"id": f"eq.{user['id']}", "select": "is_admin"}
    )
    if not rows or not rows[0]["is_admin"]:
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


@router.post("", status_code=201)
async def request_approval(body: ApprovalRequest):
    """Public: a professor asks for access. No sign-in needed."""
    email = body.email.strip().lower()
    if email.rpartition("@")[2] != UNIVERSITY_EMAIL_DOMAIN:
        raise HTTPException(status_code=403, detail="A university email address is required")

    profile = await _db(
        "GET", "profiles", params={"email": f"eq.{email}", "select": "id,role"}
    )
    if profile and profile[0]["role"] == "professor":
        raise HTTPException(status_code=409, detail="Already approved as a professor")

    rows = await _db(
        "POST",
        "professor_approvals",
        json={
            "user_id": profile[0]["id"] if profile else None,
            "email": email,
            "full_name": body.full_name.strip(),
            "department": body.department.strip(),
            "title": body.title.strip(),
            "reason": body.reason.strip(),
        },
    )  # a second pending request hits the unique index and returns 409
    return rows[0]


@router.get("/me")
async def my_status(user: dict = Depends(get_current_user)):
    """The signed-in user's most recent request."""
    rows = await _db(
        "GET",
        "professor_approvals",
        params={"email": f"eq.{user['email']}", "order": "created_at.desc", "limit": "1"},
    )
    return {"approval": rows[0] if rows else None}


@router.get("/pending")
async def list_pending(admin: dict = Depends(require_admin)):
    """Admin: everyone waiting for review, oldest first."""
    rows = await _db(
        "GET",
        "professor_approvals",
        params={"status": "eq.pending", "order": "created_at.asc"},
    )
    for row in rows:
        row["username"] = row["email"].partition("@")[0]
    return {"pending": rows}


async def _review(approval_id: UUID, new_status: str, admin: dict) -> dict:
    # Only update rows still pending, so a request can't be reviewed twice
    rows = await _db(
        "PATCH",
        "professor_approvals",
        params={"id": f"eq.{approval_id}", "status": "eq.pending"},
        json={
            "status": new_status,
            "reviewed_by": admin["id"],
            "reviewed_at": datetime.now(timezone.utc).isoformat(),
        },
    )
    if not rows:
        raise HTTPException(status_code=409, detail="Request not found or already reviewed")
    return rows[0]


@router.post("/{approval_id}/approve")
async def approve(approval_id: UUID, admin: dict = Depends(require_admin)):
    approval = await _review(approval_id, "approved", admin)
    await _db(
        "PATCH",
        "profiles",
        params={"email": f"eq.{approval['email']}"},
        json={"role": "professor"},
    )
    return {"approval": approval}


@router.post("/{approval_id}/reject")
async def reject(approval_id: UUID, admin: dict = Depends(require_admin)):
    return {"approval": await _review(approval_id, "rejected", admin)}