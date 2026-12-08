import pytest
from fastapi import HTTPException
from unittest.mock import MagicMock
from main import app
from fastapi.testclient import TestClient
from routes.auth import get_current_user
from db import get_db
from routes.profiles import clean_link, first_name, get_current_profile
client = TestClient(app)

TOKEN = "22222222-2222-2222-2222-222222222222"
USER = {"id": "u1", "email": "dnguyen@umass.edu", "full_name": "Dat Nguyen", "avatar_url": None}
PROFILE = {
    "id": "u1",
    "role": "student",
    "email": "dnguyen@umass.edu",
    "full_name": "Dat Nguyen",
    "avatar_url": None,
    "major": None,
    "bio": None,
    "graduation_date": "2027-05-01",
    "linkedin_url": None,
    "github_url": None,
    "share_token": TOKEN,
}


def login(db):
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: USER

def test_existing_user_gets_profile():
    db = MagicMock()
    db.table.return_value.select.return_value.eq.return_value.execute.return_value.data = [PROFILE]
    login(db)
    res = client.get("/api/profiles/me")
    assert res.status_code == 200
    assert res.json()["fullName"] == "Dat Nguyen"
    assert res.json()["firstName"] == "Dat"
    assert res.json()["graduationDate"] == "2027-05"
    assert res.json()["shareToken"] == TOKEN
    db.table.return_value.upsert.assert_not_called()




def test_new_user_profile_is_created():
    db = MagicMock()
    db.table.return_value.select.return_value.eq.return_value.execute.return_value.data = []
    db.table.return_value.select.return_value.eq.return_value.single.return_value.execute.return_value.data = PROFILE
    login(db)
    res = client.get("/api/profiles/me")
    assert res.status_code == 200
    db.table.return_value.upsert.assert_called_once()
    saved = db.table.return_value.upsert.call_args.args[0]
    assert saved["id"] == "u1"
    assert "role" not in saved
def test_first_name():
    assert first_name({"full_name": "Dat Nguyen", "email": "dnguyen@umass.edu"}) == "Dat"
    assert first_name({"full_name": None, "email": "dnguyen@umass.edu"}) == "dnguyen"
def test_no_token_is_rejected():
    assert client.get("/api/profiles/me").status_code == 401
    assert client.patch("/api/profiles/me", json={"bio": "hi"}).status_code == 401


def edit_db(row=PROFILE):
    db = MagicMock()
    db.table.return_value.update.return_value.eq.return_value.execute.return_value.data = [row]
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_profile] = lambda: PROFILE
    return db


def test_edit_saves_only_the_sent_fields():
    db = edit_db({**PROFILE, "bio": "Hi", "graduation_date": "2028-12-01"})
    res = client.patch(
        "/api/profiles/me",
        json={"bio": "  Hi  ", "graduationDate": "2028-12", "githubUrl": "github.com/dat/"},
    )
    assert res.status_code == 200
    assert res.json()["graduationDate"] == "2028-12"
    saved = db.table.return_value.update.call_args.args[0]
    assert saved == {"bio": "Hi", "graduation_date": "2028-12-01", "github_url": "https://github.com/dat"}
    db.table.return_value.update.return_value.eq.assert_called_once_with("id", "u1")


def test_edit_clears_with_null_or_blank():
    db = edit_db()
    assert client.patch("/api/profiles/me", json={"bio": "  ", "linkedinUrl": None, "graduationDate": None}).status_code == 200
    assert db.table.return_value.update.call_args.args[0] == {"bio": None, "linkedin_url": None, "graduation_date": None}


def test_edit_with_nothing_sent_saves_nothing():
    db = edit_db()
    assert client.patch("/api/profiles/me", json={}).status_code == 200
    db.table.return_value.update.assert_not_called()


def test_edit_rejects_bad_fields():
    edit_db()
    for change in ({"bio": "x" * 501}, {"graduationDate": "2027-13"}, {"graduationDate": "2027-05-01"}):
        assert client.patch("/api/profiles/me", json=change).status_code == 422
    res = client.patch("/api/profiles/me", json={"linkedinUrl": "https://github.com/dat"})
    assert res.status_code == 400
    assert "LinkedIn" in res.json()["detail"]


def test_clean_link():
    assert clean_link("http://www.linkedin.com/in/dat/", "linkedin.com", "LinkedIn") == "https://www.linkedin.com/in/dat"
    assert clean_link("", "github.com", "GitHub") is None
    for bad in ("https://github.com", "https://evilgithub.com/dat", "javascript:alert(1)", "ftp://github.com/dat"):
        with pytest.raises(HTTPException):
            clean_link(bad, "github.com", "GitHub")


def public_db(students, moments=()):
    tables = {name: MagicMock() for name in ("profiles", "moments")}
    tables["profiles"].select.return_value.eq.return_value.execute.return_value.data = list(students)
    (tables["moments"].select.return_value.eq.return_value.eq.return_value
        .order.return_value.order.return_value.execute.return_value.data) = list(moments)
    db = MagicMock()
    db.table.side_effect = lambda name: tables[name]
    app.dependency_overrides[get_db] = lambda: db
    return tables


def test_public_profile_shows_confirmed_moments_without_emails():
    moment = {
        "id": "m1", "title": "Demo day", "type": "presentation", "occurred_on": "2026-10-01",
        "description": None, "course": {"code": "CS 320"},
        "voucher": {"full_name": None, "email": "prof@umass.edu"},
    }
    tables = public_db([PROFILE], [moment])
    res = client.get(f"/api/profiles/public/{TOKEN}")
    assert res.status_code == 200
    body = res.json()
    assert body["fullName"] == "Dat Nguyen"
    assert body["graduationDate"] == "2027-05"
    assert body["moments"] == [{
        "id": "m1", "title": "Demo day", "type": "presentation",
        "courseCode": "CS 320", "date": "2026-10-01", "professorName": "prof",
    }]
    assert "umass.edu" not in res.text
    tables["profiles"].select.return_value.eq.assert_called_once_with("share_token", TOKEN)
    tables["moments"].select.return_value.eq.return_value.eq.assert_called_once_with("status", "confirmed")


def test_public_profile_unknown_token_is_404():
    public_db([])
    assert client.get(f"/api/profiles/public/{TOKEN}").status_code == 404
    assert client.get("/api/profiles/public/not-a-uuid").status_code == 422


def student_db(students, asked, confirmed=()):
    """profiles returns `students` for the email lookup; moments returns `asked` for the
    "did they send this professor a moment" check, and `confirmed` for the moments list."""
    tables = {"profiles": MagicMock(), "moments": MagicMock()}
    tables["profiles"].select.return_value.eq.return_value.execute.return_value.data = list(students)
    (tables["moments"].select.return_value.eq.return_value.eq.return_value
        .limit.return_value.execute.return_value.data) = list(asked)
    (tables["moments"].select.return_value.eq.return_value.eq.return_value
        .order.return_value.order.return_value.execute.return_value.data) = list(confirmed)
    db = MagicMock()
    db.table.side_effect = lambda name: tables[name]
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_profile] = lambda: {**PROFILE, "id": "prof1", "role": "professor"}
    return tables


def test_professor_sees_profile_of_student_who_asked_them():
    student = {**PROFILE, "bio": "Hi", "linkedin_url": "https://linkedin.com/in/dat"}
    moment = {
        "id": "m2", "title": "Office hours", "type": "discussion", "occurred_on": "2026-09-12",
        "description": "Talked about caching.", "course": {"code": "CS 377"},
        "voucher": {"full_name": "Other Prof", "email": "other@umass.edu"},
    }
    tables = student_db([student], [{"id": "m1"}], [moment])
    res = client.get("/api/profiles/students/DNguyen@umass.edu")
    assert res.status_code == 200
    assert res.json() == {
        "fullName": "Dat Nguyen",
        "email": "dnguyen@umass.edu",
        "bio": "Hi",
        "graduationDate": "2027-05",
        "linkedinUrl": "https://linkedin.com/in/dat",
        # Same confirmed moments the public page shows, including other professors'
        "moments": [{
            "id": "m2", "title": "Office hours", "type": "discussion", "courseCode": "CS 377",
            "date": "2026-09-12", "description": "Talked about caching.", "professorName": "Other Prof",
        }],
    }
    assert "shareToken" not in res.json()
    assert "other@umass.edu" not in res.text
    tables["profiles"].select.return_value.eq.assert_called_once_with("email", "dnguyen@umass.edu")
    tables["moments"].select.return_value.eq.assert_called_with("student_id", "u1")
    tables["moments"].select.return_value.eq.return_value.eq.assert_any_call("voucher_id", "prof1")
    tables["moments"].select.return_value.eq.return_value.eq.assert_any_call("status", "confirmed")


def test_student_profile_is_404_unless_they_asked_this_professor():
    student_db([PROFILE], [])
    res = client.get("/api/profiles/students/dnguyen@umass.edu")
    assert res.status_code == 404
    assert res.json()["detail"] == "Student not found"


def test_student_profile_unknown_email_is_404():
    student_db([], [])
    assert client.get("/api/profiles/students/nobody@umass.edu").status_code == 404


def test_student_profile_needs_sign_in():
    assert client.get("/api/profiles/students/dnguyen@umass.edu").status_code == 401


def test_public_profile_hides_professors():
    public_db([{**PROFILE, "role": "professor"}])
    assert client.get(f"/api/profiles/public/{TOKEN}").status_code == 404


def test_dual_role_account_has_a_public_profile_and_can_vouch(monkeypatch):
    """An account in DUAL_ROLE_EMAILS counts as a student and as a professor."""
    import roles
    from routes.moments import find_professor_id

    monkeypatch.setattr(roles, "DUAL_ROLE_EMAILS", frozenset({"dnguyen@umass.edu"}))
    professor_row = {**PROFILE, "role": "professor"}

    public_db([professor_row])
    assert client.get(f"/api/profiles/public/{TOKEN}").status_code == 200

    db = MagicMock()
    db.table.return_value.select.return_value.eq.return_value.execute.return_value.data = [
        {**PROFILE, "role": "student"}
    ]
    assert find_professor_id(db, "dnguyen@umass.edu") == "u1"


SETTINGS = {"theme": "light", "email_notifications": True}


@pytest.mark.parametrize("role", ["student", "professor"])
def test_account_appearance(role):
    db = edit_db({**PROFILE, **SETTINGS, "role": role, "theme": "dark"})
    app.dependency_overrides[get_current_profile] = lambda: {**PROFILE, **SETTINGS, "role": role}
    path = "/api/profiles/me/settings"
    assert client.get(path).json() == {"theme": "light", "emailNotifications": True}
    assert client.patch(path, json={"theme": "dark"}).json() == {"theme": "dark", "emailNotifications": True}
    db.table.return_value.update.assert_called_once_with({"theme": "dark"})
    db.table.return_value.update.return_value.eq.assert_called_once_with("id", PROFILE["id"])
    for invalid in (None, "system"):
        assert client.patch(path, json={"theme": invalid}).status_code == 422


@pytest.mark.parametrize("role", ["student", "professor"])
def test_account_email_notifications(role):
    db = edit_db({**PROFILE, **SETTINGS, "role": role, "email_notifications": False})
    app.dependency_overrides[get_current_profile] = lambda: {**PROFILE, **SETTINGS, "role": role}
    path = "/api/profiles/me/settings"
    assert client.get(path).json()["emailNotifications"] is True
    res = client.patch(path, json={"emailNotifications": False})
    assert res.json() == {"theme": "light", "emailNotifications": False}
    db.table.return_value.update.assert_called_once_with({"email_notifications": False})
    db.table.return_value.update.return_value.eq.assert_called_once_with("id", PROFILE["id"])
    for invalid in ({}, {"emailNotifications": None}, {"emailNotifications": "sometimes"}):
        assert client.patch(path, json=invalid).status_code == 422
    db.table.return_value.update.assert_called_once()


def test_settings_requires_authentication():
    path = "/api/profiles/me/settings"
    assert client.get(path).status_code == 401
    assert client.patch(path, json={"theme": "dark"}).status_code == 401



def test_settings_reports_missing_migration_before_read_or_write():
    db = edit_db()
    app.dependency_overrides[get_current_profile] = lambda: PROFILE
    path = "/api/profiles/me/settings"
    for response in (client.get(path), client.patch(path, json={"theme": "dark"})):
        assert response.status_code == 503
        assert "migration" in response.json()["detail"]
    db.table.return_value.update.assert_not_called()
