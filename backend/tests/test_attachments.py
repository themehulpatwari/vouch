from unittest.mock import MagicMock

from fastapi.testclient import TestClient

import routes.attachments as attachments
from db import get_db
from main import app
from routes.profiles import get_current_profile

client = TestClient(app)

MOMENT_ID = "11111111-1111-1111-1111-111111111111"
ATT_ID = "22222222-2222-2222-2222-222222222222"
ME = {"id": "student-1", "email": "me@umass.edu"}
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 100
MP4 = b"\x00\x00\x00\x18ftypmp42" + b"0" * 100
MOMENT = {"id": MOMENT_ID, "student_id": "student-1", "voucher_id": "prof-1", "status": "pending"}
ATT_ROW = {
    "id": ATT_ID,
    "storage_path": f"{MOMENT_ID}/abc.png",
    "file_name": "photo.png",
    "mime_type": "image/png",
    "size_bytes": 108,
    "created_at": "2026-11-11T00:00:00+00:00",
}
URL = f"/api/moments/{MOMENT_ID}/attachments"


def login(db, profile=ME):
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_profile] = lambda: profile


def make_db(moment=MOMENT, attachments=()):
    tables = {"moments": MagicMock(), "moment_attachments": MagicMock()}
    tables["moments"].select.return_value.eq.return_value.execute.return_value.data = (
        [moment] if moment else []
    )
    att = tables["moment_attachments"]
    rows = list(attachments)
    att.select.return_value.eq.return_value.execute.return_value.data = rows
    att.select.return_value.eq.return_value.order.return_value.execute.return_value.data = rows
    att.select.return_value.eq.return_value.eq.return_value.execute.return_value.data = rows
    att.insert.return_value.execute.return_value.data = [ATT_ROW]
    db = MagicMock()
    db.table.side_effect = lambda name: tables[name]
    db.storage.from_.return_value.create_signed_urls.return_value = [
        {"path": ATT_ROW["storage_path"], "signedURL": "https://signed.example/x"}
    ]
    return db, tables


def send(content=PNG, name="photo.png", type_="image/png"):
    return client.post(URL, files={"file": (name, content, type_)})


def test_sniff_mime_ignores_the_name():
    assert attachments.sniff_mime(PNG[:12]) == "image/png"
    assert attachments.sniff_mime(b"\xff\xd8\xff\xe0" + b"0" * 8) == "image/jpeg"
    assert attachments.sniff_mime(MP4[:12]) == "video/mp4"
    assert attachments.sniff_mime(b"MZ\x90\x00" + b"0" * 8) is None


def test_upload_stores_file_and_row():
    db, tables = make_db()
    login(db)
    res = send()
    assert res.status_code == 201
    body = res.json()
    assert body["fileName"] == "photo.png"
    assert body["url"] == "https://signed.example/x"
    saved = tables["moment_attachments"].insert.call_args.args[0]
    assert saved["moment_id"] == MOMENT_ID
    assert saved["uploaded_by"] == "student-1"
    assert saved["storage_path"].startswith(f"{MOMENT_ID}/")
    assert saved["storage_path"].endswith(".png")
    db.storage.from_.return_value.upload.assert_called_once()


def test_upload_rejects_fake_png():
    db, tables = make_db()
    login(db)
    assert send(b"MZ\x90\x00" + b"0" * 50, "virus.png", "image/png").status_code == 415
    tables["moment_attachments"].insert.assert_not_called()
    db.storage.from_.return_value.upload.assert_not_called()


def test_upload_rejects_empty_and_oversized(monkeypatch):
    db, _ = make_db()
    login(db)
    assert send(b"").status_code == 400
    monkeypatch.setattr(attachments, "MAX_BYTES", 50)
    assert send(PNG).status_code == 413


def test_upload_rejects_sixth_file():
    db, _ = make_db(attachments=[ATT_ROW] * attachments.MAX_PER_MOMENT)
    login(db)
    assert send().status_code == 400


def test_only_the_student_can_upload():
    db, _ = make_db()
    login(db, {"id": "prof-1", "email": "prof@umass.edu"})
    assert send().status_code == 403


def test_stranger_gets_404():
    db, _ = make_db()
    login(db, {"id": "someone-else", "email": "x@umass.edu"})
    assert send().status_code == 404
    assert client.get(URL).status_code == 404


def test_missing_moment_is_404():
    db, _ = make_db(moment=None)
    login(db)
    assert send().status_code == 404


def test_cannot_change_after_professor_responds():
    db, _ = make_db(moment={**MOMENT, "status": "confirmed"})
    login(db)
    assert send().status_code == 409
    assert client.delete(f"{URL}/{ATT_ID}").status_code == 409


def test_failed_insert_removes_the_stored_file():
    db, tables = make_db()
    tables["moment_attachments"].insert.return_value.execute.side_effect = Exception("db down")
    login(db)
    assert send().status_code == 500
    db.storage.from_.return_value.remove.assert_called_once()


def test_list_has_signed_urls_for_student_and_professor():
    db, _ = make_db(attachments=[ATT_ROW])
    for who in (ME, {"id": "prof-1", "email": "prof@umass.edu"}):
        login(db, who)
        res = client.get(URL)
        assert res.status_code == 200
        assert res.json()[0]["url"] == "https://signed.example/x"
    db2, _ = make_db()
    login(db2)
    assert client.get(URL).json() == []


def test_delete_removes_row_and_file():
    db, tables = make_db(attachments=[ATT_ROW])
    login(db)
    assert client.delete(f"{URL}/{ATT_ID}").status_code == 204
    tables["moment_attachments"].delete.assert_called_once()
    db.storage.from_.return_value.remove.assert_called_once_with([ATT_ROW["storage_path"]])


def test_delete_unknown_attachment_is_404():
    db, _ = make_db(attachments=[])
    login(db)
    assert client.delete(f"{URL}/{ATT_ID}").status_code == 404


def test_bad_ids_are_422():
    login(MagicMock())
    assert client.get("/api/moments/not-a-uuid/attachments").status_code == 422