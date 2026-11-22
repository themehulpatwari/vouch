from db import get_db
from main import app
from unittest.mock import MagicMock
from fastapi.testclient import TestClient
from routes.profiles import get_current_profile
client = TestClient(app)
PROFESSOR = {"id": "prof-1", "role": "professor", "email": "prof@umass.edu"}
def row(moment_id, title, created_at):
    return {
        "id": moment_id,
        "title": title,
        "created_at": created_at,
        "course": {"code": "CS 320"},
        "student": {"full_name": "Dat Nguyen", "email": "dnguyen@umass.edu"},
    }
def login_professor(rows):
    db = MagicMock()
    select = db.table.return_value.select.return_value
    select.eq.return_value.order.return_value.limit.return_value.execute.return_value.data = rows
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_profile] = lambda: PROFESSOR
    return select
def test_professor_gets_a_request_with_student_name_and_date():
    select = login_professor([row("m1", "Demo day", "2026-11-17T14:12:45+00:00")])
    res = client.get("/api/notifications")
    assert res.status_code == 200
    assert res.json()[0]["kind"] == "request"
    assert res.json()[0]["name"] == "Dat Nguyen"
    assert res.json()[0]["date"] == "2026-11-17T14:12:45+00:00"
    select.eq.assert_called_with("voucher_id", "prof-1")
    select.eq.return_value.order.assert_called_with("created_at", desc=True)
def test_professor_requests_appear_whatever_their_status():
    select = login_professor([row("m2", "Newer", "2026-11-18T09:00:00+00:00"), row("m1", "Older", "2026-11-17T09:00:00+00:00")])
    res = client.get("/api/notifications")
    assert [n["momentId"] for n in res.json()] == ["m2", "m1"]
    select.in_.assert_not_called()
    select.eq.assert_called_once_with("voucher_id", "prof-1")
