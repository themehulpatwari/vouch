from unittest.mock import MagicMock
from fastapi.testclient import TestClient
from routes.courses import to_student_course
from routes.profiles import get_current_profile
from db import get_db
from main import app
client = TestClient(app)
COURSE_ROW = {"id": "c1", "code": "CS 320", "name": "Software Engineering", "term": "Fall 2026"}


def login(db):
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_profile] = lambda: {"id": "student-1"}
def test_no_courses():
    db = MagicMock()
    db.table.return_value.select.return_value.eq.return_value.order.return_value.execute.return_value.data = []
    login(db)
    res = client.get("/api/courses")
    assert res.status_code == 200
    assert res.json() == []




def test_list_courses_for_the_caller():
    db = MagicMock()
    select = db.table.return_value.select.return_value
    select.eq.return_value.order.return_value.execute.return_value.data = [COURSE_ROW]
    login(db)
    res = client.get("/api/courses")
    assert res.status_code == 200
    assert set(res.json()[0]) == {"id", "code", "name", "term", "momentCount", "vouchers"}
    select.eq.assert_called_with("student_id", "student-1")

def test_add_course_saves_it_for_the_caller():
    db = MagicMock()
    db.table.return_value.insert.return_value.execute.return_value.data = [COURSE_ROW]
    login(db)
    res = client.post("/api/courses", json={"code": " CS 320 ", "name": "Software Engineering", "term": "Fall 2026"})
    assert res.status_code == 201
    assert res.json()["momentCount"] == 0
    assert res.json()["vouchers"] == []
    saved = db.table.return_value.insert.call_args.args[0]
    assert saved["student_id"] == "student-1"
    assert saved["code"] == "CS 320"


def test_add_course_rejects_blank_field():
    login(MagicMock())
    res = client.post("/api/courses", json={"code": " ", "name": "Software Engineering", "term": "Fall 2026"})
    assert res.status_code == 422

def test_no_token_is_rejected():
    assert client.get("/api/courses").status_code == 401


def test_to_student_course_lists_each_voucher_once():
    prof = {"full_name": "Prof Smith", "email": "smith@umass.edu", "avatar_url": None}
    row = {**COURSE_ROW, "moments": [{"voucher": prof}, {"voucher": prof}, {"voucher": None}], "course_vouchers": []}
    course = to_student_course(row)
    assert course["moment_count"] == 3
    assert course["vouchers"] == [{"name": "Prof Smith", "src": None}]
