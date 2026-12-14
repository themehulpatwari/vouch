"""Files attached to a moment, such as a photo, short video or PDF that helps a professor
remember what the moment was.

The files live in a private Supabase Storage bucket. The database stores only the
storage path, which never expires. Each time attachments are listed, a fresh
short-lived signed URL is made for each file, so a link that leaks stops working.
"""

import os
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from supabase import Client

from db import get_db
from routes.profiles import get_current_profile
from schemas import CamelModel

router = APIRouter(prefix="/api/moments", tags=["attachments"])

BUCKET = "moment-attachments"
# 4 MB: Vercel rejects request bodies over 4.5 MB, and the multipart form adds a little.
# Keep in step with the bucket's file_size_limit and frontend/lib/moment-attachments.ts.
MAX_BYTES = 4 * 1024 * 1024
MAX_PER_MOMENT = 5
SIGNED_URL_SECONDS = 3600
# The student can add or remove files only until the professor responds
EDITABLE_STATUSES = ("draft", "pending")
EXTENSIONS = {"image/png": "png", "image/jpeg": "jpg", "video/mp4": "mp4", "application/pdf": "pdf"}

ATTACHMENT_COLUMNS = "id, storage_path, file_name, mime_type, size_bytes, created_at"


class AttachmentRecord(CamelModel):
    id: str
    file_name: str
    mime_type: str
    size_bytes: int
    created_at: str
    # Short-lived link to the file. Never store it; list again to get a new one.
    url: str | None = None


def sniff_mime(head: bytes) -> str | None:
    """The file's real type, from its first bytes. The filename and the type the
    client claims are easy to fake, so neither is trusted."""
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if head.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if head[4:8] == b"ftyp":
        return "video/mp4"
    if head.startswith(b"%PDF-"):
        return "application/pdf"
    return None


def get_moment(db: Client, moment_id: UUID, profile: dict) -> dict:
    """The moment, if the caller is its student or the professor it was sent to.
    Anyone else gets the same 404 as a missing id, so moment ids can't be probed."""
    rows = (
        db.table("moments")
        .select("id, student_id, voucher_id, status")
        .eq("id", str(moment_id))
        .execute()
        .data
    )
    if not rows or profile["id"] not in (rows[0]["student_id"], rows[0]["voucher_id"]):
        raise HTTPException(404, "Moment not found")
    return rows[0]


def require_editable(moment: dict, profile: dict) -> None:
    if moment["student_id"] != profile["id"]:
        raise HTTPException(403, "Only the student who logged this moment can change its attachments.")
    if moment["status"] not in EDITABLE_STATUSES:
        raise HTTPException(409, "Attachments can't change after the professor has responded.")


def with_urls(db: Client, rows: list[dict]) -> list[dict]:
    """Shape attachment rows like AttachmentRecord, with a fresh signed URL on each."""
    if not rows:
        return []
    signed = db.storage.from_(BUCKET).create_signed_urls(
        [row["storage_path"] for row in rows], SIGNED_URL_SECONDS
    )
    urls = {item.get("path"): item.get("signedURL") or item.get("signedUrl") for item in signed}
    return [
        {
            "id": row["id"],
            "file_name": row["file_name"],
            "mime_type": row["mime_type"],
            "size_bytes": row["size_bytes"],
            "created_at": row["created_at"],
            "url": urls.get(row["storage_path"]),
        }
        for row in rows
    ]


@router.get(
    "/{moment_id}/attachments",
    response_model=list[AttachmentRecord],
    response_model_exclude_none=True,
)
def list_attachments(
    moment_id: UUID,
    profile: dict = Depends(get_current_profile),
    db: Client = Depends(get_db),
):
    """The moment's files, oldest first, each with a link that works for an hour.
    Both the student and the professor it was sent to can see them."""
    get_moment(db, moment_id, profile)
    rows = (
        db.table("moment_attachments")
        .select(ATTACHMENT_COLUMNS)
        .eq("moment_id", str(moment_id))
        .order("created_at")
        .execute()
        .data
    )
    return with_urls(db, rows)


@router.post(
    "/{moment_id}/attachments",
    response_model=AttachmentRecord,
    response_model_exclude_none=True,
    status_code=status.HTTP_201_CREATED,
)
def upload_attachment(
    moment_id: UUID,
    file: UploadFile = File(...),
    profile: dict = Depends(get_current_profile),
    db: Client = Depends(get_db),
):
    """Attach a PNG, JPEG, MP4 or PDF to a moment the caller logged."""
    moment = get_moment(db, moment_id, profile)
    require_editable(moment, profile)

    existing = (
        db.table("moment_attachments")
        .select("id")
        .eq("moment_id", str(moment_id))
        .execute()
        .data
    )
    if len(existing) >= MAX_PER_MOMENT:
        raise HTTPException(400, f"A moment can have at most {MAX_PER_MOMENT} attachments.")

    # Read one byte past the limit so an oversized file is caught without reading all of it
    data = file.file.read(MAX_BYTES + 1)
    if not data:
        raise HTTPException(400, "The file is empty.")
    if len(data) > MAX_BYTES:
        raise HTTPException(413, f"The file is too large ({MAX_BYTES // (1024 * 1024)} MB max).")

    mime_type = sniff_mime(data[:12])
    if mime_type is None:
        raise HTTPException(415, "Only PNG, JPEG, MP4 and PDF files can be attached.")

    # A random name avoids collisions and odd characters; the original name is kept in the table
    path = f"{moment_id}/{uuid4()}.{EXTENSIONS[mime_type]}"
    try:
        db.storage.from_(BUCKET).upload(path, data, {"content-type": mime_type, "upsert": "false"})
    except Exception:
        raise HTTPException(502, "Couldn't store the file. Try again.")

    try:
        row = (
            db.table("moment_attachments")
            .insert(
                {
                    "moment_id": str(moment_id),
                    "storage_path": path,
                    "file_name": os.path.basename(file.filename or "attachment")[:255],
                    "mime_type": mime_type,
                    "size_bytes": len(data),
                    "uploaded_by": profile["id"],
                }
            )
            .execute()
            .data[0]
        )
    except Exception:
        # Don't leave a file in the bucket that nothing points to
        db.storage.from_(BUCKET).remove([path])
        raise HTTPException(500, "Couldn't save the attachment. Try again.")

    return with_urls(db, [row])[0]


@router.delete("/{moment_id}/attachments/{attachment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_attachment(
    moment_id: UUID,
    attachment_id: UUID,
    profile: dict = Depends(get_current_profile),
    db: Client = Depends(get_db),
):
    """Remove a file from a moment the caller logged, before the professor responds."""
    moment = get_moment(db, moment_id, profile)
    require_editable(moment, profile)

    rows = (
        db.table("moment_attachments")
        .select("id, storage_path")
        .eq("id", str(attachment_id))
        .eq("moment_id", str(moment_id))
        .execute()
        .data
    )
    if not rows:
        raise HTTPException(404, "Attachment not found")

    db.table("moment_attachments").delete().eq("id", str(attachment_id)).execute()
    try:
        db.storage.from_(BUCKET).remove([rows[0]["storage_path"]])
    except Exception:
        pass  # the row is gone; a leftover private file is harmless