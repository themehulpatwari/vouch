from unittest.mock import MagicMock

from fastapi.testclient import TestClient
from postgrest.exceptions import APIError

from db import get_db
from main import app
from routes.auth import UNIVERSITY_EMAIL_DOMAIN
from routes.profiles import get_current_profile

client = TestClient(app)

APPROVAL_ID = "22222222-2222-2222-2222-222222222222"
PROF_EMAIL = f"prof@{UNIVERSITY_EMAIL_DOMAIN}"
BODY = {
    "full_name": " Ada Prof ",
    "email": f" Prof@{UNIVERSITY_EMAIL_DOMAIN} ",
    "department": "Computer Science",
    "title": "Assistant Professor",
    "reason": "I teach CS 320.",
}
STUDENT = {"id": "user-1", "email": PROF_EMAIL, "role": "student", "is_admin": False}
ADMIN = {"id": "admin-1", "email": f"admin@{UNIVERSITY_EMAIL_DOMAIN}", "role": "student", "is_admin": True}


def tables_db(*names):
    tables = {name: MagicMock() for name in names}
    db = MagicMock()
    db.table.side_effect = lambda name: tables[name]
    app.dependency_overrides[get_db] = lambda: db
    return tables


def login(profile):
    app.dependency_overrides[get_current_profile] = lambda: profile


def latest_rows(table, rows):
    query = table.select.return_value.eq.return_value.order.return_value.limit.return_value
    query.execute.return_value.data = rows


# POST /approvals


def test_request_is_saved_trimmed_and_lowercased():
    tables = tables_db("profiles", "professor_approvals")
    tables["profiles"].select.return_value.eq.return_value.execute.return_value.data = []
    tables["professor_approvals"].insert.return_value.execute.return_value.data = [{"id": APPROVAL_ID}]

    res = client.post("/approvals", json=BODY)

    assert res.status_code == 201
    saved = tables["professor_approvals"].insert.call_args.args[0]
    assert saved["email"] == PROF_EMAIL
    assert saved["full_name"] == "Ada Prof"
    assert saved["user_id"] is None


def test_request_needs_a_university_email():
    tables_db("profiles", "professor_approvals")
    assert client.post("/approvals", json={**BODY, "email": "prof@gmail.com"}).status_code == 403


def test_request_rejects_existing_professor():
    tables = tables_db("profiles", "professor_approvals")
    tables["profiles"].select.return_value.eq.return_value.execute.return_value.data = [
        {"id": "user-1", "role": "professor"}
    ]
    assert client.post("/approvals", json=BODY).status_code == 409
    tables["professor_approvals"].insert.assert_not_called()


def test_second_pending_request_is_409():
    tables = tables_db("profiles", "professor_approvals")
    tables["profiles"].select.return_value.eq.return_value.execute.return_value.data = []
    tables["professor_approvals"].insert.return_value.execute.side_effect = APIError(
        {"code": "23505", "message": "duplicate key"}
    )
    res = client.post("/approvals", json=BODY)
    assert res.status_code == 409
    assert res.json()["detail"] == "A request already exists for this email"


# GET /approvals/status


def test_status_approved_for_professor_profile():
    tables_db("professor_approvals")
    login({**STUDENT, "role": "professor"})
    assert client.get("/approvals/status").json() == {"status": "approved"}


def test_status_approved_for_dual_role_student(monkeypatch):
    import roles

    monkeypatch.setattr(roles, "DUAL_ROLE_EMAILS", frozenset({PROF_EMAIL}))
    tables_db("professor_approvals")
    login(STUDENT)
    assert client.get("/approvals/status").json() == {"status": "approved"}


def test_status_pending_includes_submitted_at():
    tables = tables_db("professor_approvals")
    latest_rows(tables["professor_approvals"], [{"status": "pending", "created_at": "2026-11-02T10:00:00Z"}])
    login(STUDENT)
    assert client.get("/approvals/status").json() == {
        "status": "pending",
        "submittedAt": "2026-11-02T10:00:00Z",
    }


def test_status_none_without_request_or_after_rejection():
    tables = tables_db("professor_approvals")
    login(STUDENT)
    latest_rows(tables["professor_approvals"], [])
    assert client.get("/approvals/status").json() == {"status": "none"}
    latest_rows(tables["professor_approvals"], [{"status": "rejected", "created_at": "x"}])
    assert client.get("/approvals/status").json() == {"status": "none"}


def test_status_needs_a_token():
    assert client.get("/approvals/status").status_code == 401


# Admin endpoints


def test_admin_endpoints_reject_non_admins():
    tables_db("profiles", "professor_approvals")
    login(STUDENT)
    assert client.get("/approvals/pending").status_code == 403
    assert client.post(f"/approvals/{APPROVAL_ID}/approve").status_code == 403
    assert client.post(f"/approvals/{APPROVAL_ID}/reject").status_code == 403


def test_list_pending_adds_username():
    tables = tables_db("professor_approvals")
    query = tables["professor_approvals"].select.return_value.eq.return_value.order.return_value
    query.execute.return_value.data = [{"id": APPROVAL_ID, "email": PROF_EMAIL}]
    login(ADMIN)
    res = client.get("/approvals/pending")
    assert res.status_code == 200
    assert res.json()["pending"][0]["username"] == "prof"


def test_approve_marks_reviewed_and_promotes_profile():
    tables = tables_db("profiles", "professor_approvals")
    review = tables["professor_approvals"].update.return_value.eq.return_value.eq.return_value
    review.execute.return_value.data = [{"id": APPROVAL_ID, "email": PROF_EMAIL, "status": "approved"}]
    login(ADMIN)

    res = client.post(f"/approvals/{APPROVAL_ID}/approve")

    assert res.status_code == 200
    update = tables["professor_approvals"].update.call_args.args[0]
    assert update["status"] == "approved"
    assert update["reviewed_by"] == "admin-1"
    tables["profiles"].update.assert_called_with({"role": "professor"})
    tables["profiles"].update.return_value.eq.assert_called_with("email", PROF_EMAIL)


def test_reject_does_not_touch_profile():
    tables = tables_db("profiles", "professor_approvals")
    review = tables["professor_approvals"].update.return_value.eq.return_value.eq.return_value
    review.execute.return_value.data = [{"id": APPROVAL_ID, "email": PROF_EMAIL, "status": "rejected"}]
    login(ADMIN)
    assert client.post(f"/approvals/{APPROVAL_ID}/reject").status_code == 200
    tables["profiles"].update.assert_not_called()


def test_reviewing_twice_is_409():
    tables = tables_db("profiles", "professor_approvals")
    review = tables["professor_approvals"].update.return_value.eq.return_value.eq.return_value
    review.execute.return_value.data = []
    login(ADMIN)
    assert client.post(f"/approvals/{APPROVAL_ID}/approve").status_code == 409
    tables["profiles"].update.assert_not_called()
