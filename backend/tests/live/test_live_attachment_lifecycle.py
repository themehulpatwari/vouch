import pytest
from postgrest.exceptions import APIError


def test_upload_download_and_delete_while_pending(
    student, professor, other, new_moment, make_png, rows, stored_files, download
):
    moment_id = new_moment(student, professor)["id"]
    url = f"/api/moments/{moment_id}/attachments"
    payload = make_png()

    res = student.post(url, files={"file": ("photo.png", payload, "image/png")})
    assert res.status_code == 201, res.text
    uploaded = res.json()
    assert uploaded["fileName"] == "photo.png"
    assert uploaded["mimeType"] == "image/png"
    assert uploaded["sizeBytes"] == len(payload)

    row = rows("moment_attachments", "id, storage_path, uploaded_by, size_bytes", moment_id=moment_id)[0]
    assert row["id"] == uploaded["id"]
    assert row["uploaded_by"] == student.id
    assert row["size_bytes"] == len(payload)
    assert row["storage_path"].startswith(f"{moment_id}/")
    assert row["storage_path"] in stored_files(moment_id)

    listed = professor.get(url)
    assert listed.status_code == 200, listed.text
    items = listed.json()
    assert [item["id"] for item in items] == [uploaded["id"]]
    signed_url = items[0]["url"]
    fetched = download(signed_url)
    assert fetched.status_code == 200
    assert fetched.content == payload

    assert other.get(url).status_code == 404
    assert other.post(url, files={"file": ("x.png", make_png(), "image/png")}).status_code == 404
    assert other.delete(f"{url}/{uploaded['id']}").status_code == 404
    assert professor.post(url, files={"file": ("x.png", make_png(), "image/png")}).status_code == 403
    assert professor.delete(f"{url}/{uploaded['id']}").status_code == 403
    assert len(rows("moment_attachments", "id", moment_id=moment_id)) == 1
    assert row["storage_path"] in stored_files(moment_id)

    assert student.delete(f"{url}/{uploaded['id']}").status_code == 204
    assert rows("moment_attachments", "id", moment_id=moment_id) == []
    assert row["storage_path"] not in stored_files(moment_id)
    assert professor.get(url).json() == []
    assert download(signed_url).status_code != 200


def test_files_are_locked_once_the_professor_responds_and_unlock_on_undo(
    student, professor, new_moment, make_png, rows, stored_files
):
    moment_id = new_moment(student, professor)["id"]
    url = f"/api/moments/{moment_id}/attachments"
    png = lambda: {"file": ("photo.png", make_png(), "image/png")}

    attachment_id = student.post(url, files=png()).json()["id"]
    path = rows("moment_attachments", "storage_path", id=attachment_id)[0]["storage_path"]

    status_url = f"/api/moments/{moment_id}/status"
    assert professor.patch(status_url, json={"status": "confirmed"}).status_code == 200
    assert student.post(url, files=png()).status_code == 409
    assert student.delete(f"{url}/{attachment_id}").status_code == 409
    assert len(rows("moment_attachments", "id", moment_id=moment_id)) == 1
    assert path in stored_files(moment_id)

    assert professor.patch(status_url, json={"status": "pending"}).status_code == 200
    assert student.delete(f"{url}/{attachment_id}").status_code == 204
    assert rows("moment_attachments", "id", moment_id=moment_id) == []
    assert path not in stored_files(moment_id)


def test_upload_rules_hold_against_real_storage(student, professor, new_moment, make_png, db, rows, stored_files):
    moment_id = new_moment(student, professor)["id"]
    url = f"/api/moments/{moment_id}/attachments"

    fake = {"file": ("virus.png", b"MZ\x90\x00" + b"0" * 50, "image/png")}
    assert student.post(url, files=fake).status_code == 415
    assert rows("moment_attachments", "id", moment_id=moment_id) == []
    assert stored_files(moment_id) == set()

    for _ in range(5):
        res = student.post(url, files={"file": ("p.png", make_png(), "image/png")})
        assert res.status_code == 201, res.text
    assert student.post(url, files={"file": ("p.png", make_png(), "image/png")}).status_code == 400
    assert len(rows("moment_attachments", "id", moment_id=moment_id)) == 5
    assert len(stored_files(moment_id)) == 5

    with pytest.raises(APIError) as error:
        db.table("moment_attachments").insert(
            {
                "moment_id": moment_id,
                "storage_path": f"{moment_id}/direct-insert.png",
                "file_name": "direct.png",
                "mime_type": "image/png",
                "size_bytes": 1,
            }
        ).execute()
    assert "at most 5" in str(error.value)
    assert len(rows("moment_attachments", "id", moment_id=moment_id)) == 5
