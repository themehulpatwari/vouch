from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from db import get_db
from main import app
from routes.auth import UNIVERSITY_EMAIL_DOMAIN
from routes.moments import to_record
from routes.profiles import get_current_profile

client = TestClient(app)

MOMENT_ID = "11111111-1111-1111-1111-111111111111"
URL = f"/api/moments/{MOMENT_ID}/comments"
STUDENT = {"id": "student-1", "full_name": "Dat Nguyen", "email": f"dat@{UNIVERSITY_EMAIL_DOMAIN}"}
PROFESSOR = {"id": "prof-1", "full_name": None, "email": f"prof@{UNIVERSITY_EMAIL_DOMAIN}"}
OUTSIDER = {"id": "someone-else", "full_name": "Other", "email": f"other@{UNIVERSITY_EMAIL_DOMAIN}"}
MOMENT = {"id": MOMENT_ID, "student_id": STUDENT["id"], "voucher_id": PROFESSOR["id"]}

THREAD = [
    {
        "id": "c1",
        "body": "Here are my slides.",
        "created_at": "2026-11-12T18:00:00+00:00",
        "author_id": STUDENT["id"],
        "author": {"full_name": STUDENT["full_name"], "email": STUDENT["email"]},
    },
    {
        "id": "c2",
        "body": "Thanks, confirming now.",
        "created_at": "2026-11-12T19:00:00+00:00",
        "author_id": PROFESSOR["id"],
        "author": {"full_name": None, "email": PROFESSOR["email"]},
    },
    {
        "id": "c3",
        "body": "From an account that was deleted",
        "created_at": "2026-11-12T20:00:00+00:00",
        "author_id": None,
        "author": None,
    },
]


def comments_db(moments=(MOMENT,), thread=THREAD):
    tables = {name: MagicMock() for name in ("moments", "moment_comments")}
    tables["moments"].select.return_value.eq.return_value.execute.return_value.data = list(moments)
    comments = tables["moment_comments"]
    comments.select.return_value.eq.return_value.order.return_value.execute.return_value.data = list(thread)

    # Like the database, hand back the saved row with its id and timestamp filled in
    def insert(row):
        saved = MagicMock()
        saved.execute.return_value.data = [{**row, "id": "c4", "created_at": "2026-11-12T21:00:00+00:00"}]
        return saved

    comments.insert.side_effect = insert
    db = MagicMock()
    db.table.side_effect = lambda name: tables[name]
    return db, tables


def login(db, profile):
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_profile] = lambda: profile


def test_thread_is_read_oldest_first_with_author_roles():
    db, tables = comments_db()
    login(db, STUDENT)
    res = client.get(URL)
    assert res.status_code == 200
    first, second, deleted = res.json()
    assert first["authorRole"] == "student"
    assert first["authorName"] == "Dat Nguyen"
    assert second["authorRole"] == "professor"
    assert second["authorName"] == "prof"
    assert deleted == {"id": "c3", "body": "From an account that was deleted", "createdAt": "2026-11-12T20:00:00+00:00"}
    select = tables["moment_comments"].select.return_value
    select.eq.assert_called_with("moment_id", MOMENT_ID)
    select.eq.return_value.order.assert_called_with("created_at")


def test_professor_can_read_the_thread_too():
    db, _ = comments_db()
    login(db, PROFESSOR)
    assert client.get(URL).status_code == 200


def test_empty_thread_is_an_empty_list():
    db, _ = comments_db(thread=())
    login(db, STUDENT)
    res = client.get(URL)
    assert res.status_code == 200
    assert res.json() == []


def test_outsider_and_missing_moment_get_404():
    db, tables = comments_db()
    login(db, OUTSIDER)
    assert client.get(URL).status_code == 404
    assert client.post(URL, json={"body": "hi"}).status_code == 404
    tables["moment_comments"].insert.assert_not_called()

    db, _ = comments_db(moments=())
    login(db, STUDENT)
    res = client.get(URL)
    assert res.status_code == 404
    assert res.json()["detail"] == "Moment not found"


def test_post_saves_a_trimmed_comment_from_the_caller():
    db, tables = comments_db()
    login(db, PROFESSOR)
    res = client.post(URL, json={"body": "  New comment  "})
    assert res.status_code == 201
    saved = tables["moment_comments"].insert.call_args.args[0]
    assert saved == {"moment_id": MOMENT_ID, "author_id": PROFESSOR["id"], "body": "New comment"}
    assert res.json()["authorRole"] == "professor"
    assert res.json()["authorEmail"] == PROFESSOR["email"]


def test_student_comment_is_marked_student():
    db, _ = comments_db()
    login(db, STUDENT)
    res = client.post(URL, json={"body": "New comment"})
    assert res.status_code == 201
    assert res.json()["authorRole"] == "student"


def test_post_rejects_blank_long_and_missing_body():
    db, tables = comments_db()
    login(db, STUDENT)
    for body in [{"body": "   "}, {"body": "x" * 1001}, {}]:
        assert client.post(URL, json=body).status_code == 422
    assert client.post(URL, json={"body": "x" * 1000}).status_code == 201
    assert tables["moment_comments"].insert.call_count == 1


def test_bad_moment_id_is_422():
    login(MagicMock(), STUDENT)
    assert client.get("/api/moments/not-a-uuid/comments").status_code == 422
    assert client.post("/api/moments/not-a-uuid/comments", json={"body": "hi"}).status_code == 422


def test_no_token_is_rejected():
    assert client.get(URL).status_code == 401
    assert client.post(URL, json={"body": "hi"}).status_code == 401


def test_moment_record_includes_comment_count():
    row = {
        "id": MOMENT_ID,
        "title": "Demo day",
        "type": "presentation",
        "occurred_on": "2026-10-01",
        "status": "pending",
        "course": {"code": "CS 320"},
        "student": {"full_name": STUDENT["full_name"], "email": STUDENT["email"]},
        "voucher": {"full_name": None, "email": PROFESSOR["email"]},
    }
    assert to_record({**row, "comments": [{"count": 3}]})["comment_count"] == 3
    assert to_record(row)["comment_count"] == 0
