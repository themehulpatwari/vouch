"""Comments on a moment: one flat thread between the student who logged it and the
professor asked to vouch for it. Comments can't be edited or deleted.

Docs: docs/comments.md
"""

from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import Field
from supabase import Client

from db import get_db
from routes.profiles import display_name
from routes.profiles import get_current_profile
from schemas import CamelModel, NonEmptyStr

router = APIRouter(prefix="/api/moments", tags=["comments"])

COMMENT_COLUMNS = "id, body, created_at, author_id, author:profiles!author_id(full_name, email)"


class CommentRecord(CamelModel):
    id: str
    body: str
    created_at: str
    # All three are None only if the author's account was deleted (author_id is set to null)
    author_name: str | None = None
    author_email: str | None = None
    author_role: Literal["student", "professor"] | None = None


class NewComment(CamelModel):
    # Same limit as the moment_comments_body_check constraint
    body: NonEmptyStr = Field(max_length=1000)


def get_moment_for(db: Client, moment_id: UUID, profile: dict) -> dict:
    """The moment, if the caller is its student or the professor it was sent to.

    Anyone else gets the same 404 as a missing id, so moment ids can't be probed.
    """
    rows = (
        db.table("moments")
        .select("id, student_id, voucher_id")
        .eq("id", str(moment_id))
        .execute()
        .data
    )
    if not rows or profile["id"] not in (rows[0]["student_id"], rows[0]["voucher_id"]):
        raise HTTPException(404, "Moment not found")
    return rows[0]


def to_comment(row: dict, moment: dict) -> dict:
    """Shape a moment_comments row (with its author) like CommentRecord.

    The author's role isn't stored: it comes from which side of the moment they're on.
    """
    comment = {"id": row["id"], "body": row["body"], "created_at": row["created_at"]}
    author = row.get("author")
    if not author:
        return comment
    if row["author_id"] == moment["student_id"]:
        role = "student"
    elif row["author_id"] == moment["voucher_id"]:
        role = "professor"
    else:
        role = None
    return {
        **comment,
        "author_name": display_name(author),
        "author_email": author["email"],
        "author_role": role,
    }


@router.get(
    "/{moment_id}/comments",
    response_model=list[CommentRecord],
    response_model_exclude_none=True,
)
def list_comments(
    moment_id: UUID,
    profile: dict = Depends(get_current_profile),
    db: Client = Depends(get_db),
):
    """The moment's comments, oldest first."""
    moment = get_moment_for(db, moment_id, profile)
    rows = (
        db.table("moment_comments")
        .select(COMMENT_COLUMNS)
        .eq("moment_id", str(moment_id))
        .order("created_at")
        .execute()
        .data
    )
    return [to_comment(row, moment) for row in rows]


@router.post(
    "/{moment_id}/comments",
    response_model=CommentRecord,
    response_model_exclude_none=True,
    status_code=status.HTTP_201_CREATED,
)
def add_comment(
    moment_id: UUID,
    body: NewComment,
    profile: dict = Depends(get_current_profile),
    db: Client = Depends(get_db),
):
    """The moment's student or professor adds a comment, whatever the moment's status."""
    moment = get_moment_for(db, moment_id, profile)
    row = (
        db.table("moment_comments")
        .insert({"moment_id": str(moment_id), "author_id": profile["id"], "body": body.body})
        .execute()
        .data[0]
    )
    # The caller is the author, so their profile stands in for the author join
    return to_comment({**row, "author": profile}, moment)
