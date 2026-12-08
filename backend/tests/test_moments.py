from routes.moments import to_record
from routes.profiles import get_current_profile
from unittest.mock import MagicMock, patch
from routes.courses import find_or_create_course, term_for

from fastapi.testclient import TestClient
from db import get_db
from main import app
from routes.auth import UNIVERSITY_EMAIL_DOMAIN
from datetime import date
client = TestClient(app)
MOMENT_ID = "11111111-1111-1111-1111-111111111111"
PROF_EMAIL = f"prof@{UNIVERSITY_EMAIL_DOMAIN}"
ME = {"id": "student-1", "email": f"me@{UNIVERSITY_EMAIL_DOMAIN}"}
ROW = {
    "id": MOMENT_ID,
    "title": "Demo day",
    "type": "presentation",
    "occurred_on": "2026-10-01",
    "status": "pending",
    "description": None,
    "course": {"code": "CS 320"},
    "student": {"full_name": "Me", "email": ME["email"]},
    "voucher": {"full_name": None, "email": PROF_EMAIL},
}
BODY = {
    "title": " Demo day ",
    "type": "presentation",
    "courseCode": "cs 320",
    "date": "2026-10-01",
    "professorEmail": f" {PROF_EMAIL} ",
}
def login(db):
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_profile] = lambda: ME



def post_db(professors=({"id": "prof-1", "role": "professor", "email": PROF_EMAIL},), courses=({"id": "c1", "code": "CS 320"},)):
    tables = {name: MagicMock() for name in ("profiles", "courses", "moments")}
    tables["profiles"].select.return_value.eq.return_value.execute.return_value.data = list(professors)
    tables["courses"].select.return_value.eq.return_value.execute.return_value.data = list(courses)
    tables["moments"].insert.return_value.execute.return_value.data = [{"id": MOMENT_ID}]
    tables["moments"].select.return_value.eq.return_value.execute.return_value.data = [ROW]
    db = MagicMock()
    db.table.side_effect = lambda name: tables[name]
    return db, tables
def test_list_as_student_and_professor_filter_by_the_right_column():
    db = MagicMock()
    select = db.table.return_value.select.return_value
    select.eq.return_value.order.return_value.order.return_value.execute.return_value.data = [ROW]
    login(db)
    assert client.get("/api/moments").status_code == 200
    select.eq.assert_called_with("student_id", "student-1")
    assert client.get("/api/moments?as=professor").status_code == 200
    select.eq.assert_called_with("voucher_id", "student-1")
    assert client.get("/api/moments?as=admin").status_code == 422
def test_no_token_is_rejected():
    assert client.get("/api/moments").status_code == 401



def test_log_moment_is_pending_and_trimmed():
    db, tables = post_db()
    login(db)
    res = client.post("/api/moments", json=BODY)
    assert res.status_code == 201
    assert res.json()["status"] == "pending"
    saved = tables["moments"].insert.call_args.args[0]
    assert saved["title"] == "Demo day"
    assert saved["student_id"] == "student-1"
    tables["profiles"].select.return_value.eq.assert_called_with("email", PROF_EMAIL)
def test_log_moment_rejects_bad_professor_email():
    db, _ = post_db()
    login(db)
    assert client.post("/api/moments", json={**BODY, "professorEmail": "x@gmail.com"}).status_code == 400
    db, _ = post_db(professors=())
    login(db)
    assert client.post("/api/moments", json=BODY).status_code == 400

def test_log_moment_rejects_bad_fields():
    db, _ = post_db()
    login(db)
    for change in [{"type": "party"}, {"title": " "}, {"date": "not-a-date"}]:
        assert client.post("/api/moments", json={**BODY, **change}).status_code == 422

def test_confirm_sets_confirmed_at_and_pending_clears_it():
    db = MagicMock()
    update = db.table.return_value.update
    update.return_value.eq.return_value.eq.return_value.execute.return_value.data = [{"id": MOMENT_ID}]
    db.table.return_value.select.return_value.eq.return_value.execute.return_value.data = [ROW]
    login(db)
    assert client.patch(f"/api/moments/{MOMENT_ID}/status", json={"status": "confirmed"}).status_code == 200
    assert update.call_args.args[0]["confirmed_at"] is not None
    assert client.patch(f"/api/moments/{MOMENT_ID}/status", json={"status": "pending"}).status_code == 200
    assert update.call_args.args[0]["confirmed_at"] is None


def test_patch_someone_elses_moment_is_404():
    db = MagicMock()
    db.table.return_value.update.return_value.eq.return_value.eq.return_value.execute.return_value.data = []
    login(db)

    assert client.patch(f"/api/moments/{MOMENT_ID}/status", json={"status": "confirmed"}).status_code == 404
def test_patch_rejects_bad_status_and_bad_id():
    login(MagicMock())
    assert client.patch(f"/api/moments/{MOMENT_ID}/status", json={"status": "draft"}).status_code == 422
    assert client.patch("/api/moments/not-a-uuid/status", json={"status": "confirmed"}).status_code == 422

def test_edit_changes_only_the_sent_fields():
    db, update = edit_db()
    login(db)
    res = client.patch(f"/api/moments/{MOMENT_ID}", json={"title": " New title "})
    assert res.status_code == 200
    assert update.call_args.args[0] == {"title": "New title"}


def test_to_record_names_fall_back_to_email():
    record = to_record(ROW)
    assert record["professor_name"] == "prof"
    assert record["student_name"] == "Me"
def test_term_for():
    assert term_for(date(2026, 2, 1)) == "Spring 2026"
    assert term_for(date(2026, 7, 1)) == "Summer 2026"
    assert term_for(date(2026, 10, 1)) == "Fall 2026"
def test_find_or_create_course_reuses_or_creates():
    db, tables = post_db()
    assert find_or_create_course(db, "student-1", "cs 320", date(2026, 10, 1)) == "c1"
    tables["courses"].insert.assert_not_called()
    tables["courses"].insert.return_value.execute.return_value.data = [{"id": "c2"}]
    assert find_or_create_course(db, "student-1", "math 131", date(2026, 10, 1)) == "c2"
    assert tables["courses"].insert.call_args.args[0]["code"] == "MATH 131"


def edit_db(status="pending", found=True):
    current = {"id": MOMENT_ID,
        "course_id": "c1",
        "voucher_id": "prof-1",
        "type": "presentation",
        "title": "Demo day",
        "description": None,
        "occurred_on": "2026-10-01",
        "status": status,
    }
    db = MagicMock()
    moments = db.table.return_value
    moments.select.return_value.eq.return_value.eq.return_value.execute.return_value.data = [current] if found else []
    moments.select.return_value.eq.return_value.execute.return_value.data = [ROW]
    return db, moments.update;

def test_edit_confirmed_moment_goes_back_to_pending():
    db, update = edit_db(status="confirmed")
    login(db)
    client.patch(f"/api/moments/{MOMENT_ID}", json={"title": "New title"})
    assert update.call_args.args[0]["status"] == "pending"
    assert update.call_args.args[0]["confirmed_at"] is None

def test_edit_with_no_real_change_does_not_update():
    db, update = edit_db(status="confirmed")
    login(db)
    res = client.patch(f"/api/moments/{MOMENT_ID}", json={"title": "Demo day"})
    assert res.status_code == 200
    update.assert_not_called()
def test_edit_someone_elses_moment_is_404():
    db, _ = edit_db(found=False)
    login(db)
    assert client.patch(f"/api/moments/{MOMENT_ID}", json={"title": "x"}).status_code == 404
def test_edit_rejects_null_title():
    db, _ = edit_db()
    login(db)
    assert client.patch(f"/api/moments/{MOMENT_ID}", json={"title": None}).status_code == 422
def test_to_record_comment_count():
    assert to_record(ROW)["comment_count"] == 0
    assert to_record({**ROW, "comments": [{"count": 3}]})["comment_count"] == 3


def test_log_moment_emails_the_professor_unless_they_turned_emails_off():
    for setting, sent in ((True, True), (False, False)):
        db, tables = post_db()
        tables["moments"].select.return_value.eq.return_value.execute.return_value.data = [
            {**ROW, "voucher": {**ROW["voucher"], "email_notifications": setting}}
        ]
        login(db)
        with patch("routes.moments.notify_professor_of_moment_request") as notify:
            assert client.post("/api/moments", json=BODY).status_code == 201
        assert notify.called is sent
        if sent:
            assert notify.call_args.args[0]["professor_email"] == PROF_EMAIL


def test_confirm_emails_the_student_unless_they_turned_emails_off():
    for setting, sent in ((True, True), (False, False)):
        db = MagicMock()
        db.table.return_value.update.return_value.eq.return_value.eq.return_value.execute.return_value.data = [{"id": MOMENT_ID}]
        db.table.return_value.select.return_value.eq.return_value.execute.return_value.data = [
            {**ROW, "student": {**ROW["student"], "email_notifications": setting}}
        ]
        login(db)
        with patch("routes.moments.notify_students_of_vouch") as notify:
            assert client.patch(f"/api/moments/{MOMENT_ID}/status", json={"status": "confirmed"}).status_code == 200
            assert client.patch(f"/api/moments/{MOMENT_ID}/status", json={"status": "declined"}).status_code == 200
        assert notify.call_count == (1 if sent else 0)


def test_professor_request_email_escapes_the_student_input_and_links_to_pending():
    from emails import notify_professor_of_moment_request
    record = {**to_record(ROW), "title": "<b>Demo</b>"}
    with patch("emails.send_email", return_value=True) as send:
        assert notify_professor_of_moment_request(record) is True
    to, subject, body = send.call_args.args
    assert to == [PROF_EMAIL]
    assert "Me" in subject
    assert "&lt;b&gt;Demo&lt;/b&gt;" in body and "<b>Demo</b>" not in body
    assert "/professor/pending" in body
