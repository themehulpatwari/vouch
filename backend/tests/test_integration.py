import uuid
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import httpx
import pytest
from fastapi.testclient import TestClient
from postgrest.exceptions import APIError

import routes.auth as auth_module
from db import get_db
from main import app
from routes.auth import UNIVERSITY_EMAIL_DOMAIN as DOMAIN

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 100

USERS = {
    "student": ("student-1", "Sam Student"),
    "prof": ("prof-1", "Pat Prof"),
    "admin": ("admin-1", "Alex Admin"),
    "other": ("other-1", "Olive Other"),
}


class FakeSupabaseAuth:
    def __init__(self, *args, **kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        return False

    async def get(self, url, headers=None):
        token = headers["Authorization"].removeprefix("Bearer ")
        if token == "down":
            raise httpx.RequestError("supabase unreachable")
        if token == "outsider":
            body = {"id": "outsider-1", "email": "someone@gmail.com"}
            return SimpleNamespace(status_code=200, json=lambda: body)
        if token in USERS:
            user_id, name = USERS[token]
            body = {
                "id": user_id,
                "email": f"{token}@{DOMAIN}",
                "user_metadata": {"full_name": name},
            }
            return SimpleNamespace(status_code=200, json=lambda: body)
        return SimpleNamespace(status_code=401, json=lambda: {})


class FakeStorage:
    def __init__(self):
        self.files = {}

    def from_(self, bucket):
        return self

    def upload(self, path, data, options=None):
        self.files[path] = data

    def remove(self, paths):
        for path in paths:
            self.files.pop(path, None)

    def create_signed_urls(self, paths, seconds):
        return [{"path": p, "signedURL": f"https://signed.example/{p}"} for p in paths]


DEFAULTS = {
    "profiles": {
        "role": "student", "is_admin": False, "full_name": None,
        "avatar_url": None, "major": None, "grad_year": None,
        "graduation_date": None, "bio": None,
        "linkedin_url": None, "github_url": None,
    },
    "professor_approvals": {"status": "pending"},
    "moments": {"description": None, "confirmed_at": None},
}


class FakeDB:
    def __init__(self):
        self.data = {
            "profiles": [], "courses": [], "moments": [],
            "professor_approvals": [], "moment_attachments": [],
        }
        self.storage = FakeStorage()
        self._tick = 0

    def table(self, name):
        return FakeQuery(self, name)

    def add(self, table, row):
        new = {**DEFAULTS.get(table, {}), **row}
        if table == "professor_approvals" and new["status"] == "pending":
            if any(r["email"] == new["email"] and r["status"] == "pending"
                   for r in self.data[table]):
                raise APIError({"code": "23505", "message": "duplicate key"})
        new.setdefault("id", str(uuid.uuid4()))
        if table == "profiles":
            new.setdefault("share_token", str(uuid.uuid4()))
        self._tick += 1
        base = datetime(2026, 11, 1, tzinfo=timezone.utc)
        new["created_at"] = (base + timedelta(seconds=self._tick)).isoformat()
        self.data[table].append(new)
        return dict(new)

    def profile(self, profile_id):
        return next((dict(p) for p in self.data["profiles"] if p["id"] == profile_id), None)

    def with_joins(self, table, row, cols):
        out = dict(row)
        if table == "moments" and "course:courses" in cols:
            out["course"] = next(c for c in self.data["courses"] if c["id"] == row["course_id"])
            out["student"] = self.profile(row["student_id"])
            out["voucher"] = self.profile(row["voucher_id"])
        if table == "courses" and "moments(" in cols:
            out["moments"] = [
                {"voucher": self.profile(m["voucher_id"])}
                for m in self.data["moments"] if m["course_id"] == row["id"]
            ]
            out["course_vouchers"] = []
        return out


class FakeQuery:
    def __init__(self, db, table):
        self.db, self.table = db, table
        self.op, self.cols, self.payload = "select", "*", None
        self.filters, self.orders = [], []
        self.max_rows, self.one, self.ignore_dupes = None, False, False

    def select(self, cols="*"):
        self.op, self.cols = "select", cols
        return self

    def insert(self, row):
        self.op, self.payload = "insert", row
        return self

    def upsert(self, row, on_conflict=None, ignore_duplicates=False):
        self.op, self.payload, self.ignore_dupes = "upsert", row, ignore_duplicates
        return self

    def update(self, values):
        self.op, self.payload = "update", values
        return self

    def delete(self):
        self.op = "delete"
        return self

    def eq(self, col, val):
        self.filters.append((col, val))
        return self

    def order(self, col, desc=False):
        self.orders.append((col, desc))
        return self

    def limit(self, n):
        self.max_rows = n
        return self

    def single(self):
        self.one = True
        return self

    def execute(self):
        rows = self.db.data[self.table]
        hits = [r for r in rows if all(r.get(c) == v for c, v in self.filters)]

        if self.op == "insert":
            data = [self.db.add(self.table, self.payload)]
        elif self.op == "upsert":
            exists = any(r["id"] == self.payload["id"] for r in rows)
            data = [] if exists and self.ignore_dupes else [self.db.add(self.table, self.payload)]
        elif self.op == "update":
            for r in hits:
                r.update(self.payload)
            data = [dict(r) for r in hits]
        elif self.op == "delete":
            for r in hits:
                rows.remove(r)
            data = hits
        else:
            for col, desc in reversed(self.orders):
                hits.sort(key=lambda r: r.get(col) or "", reverse=desc)
            if self.max_rows is not None:
                hits = hits[: self.max_rows]
            data = [self.db.with_joins(self.table, r, self.cols) for r in hits]
            if self.one:
                data = data[0]
        return SimpleNamespace(data=data)


@pytest.fixture
def world(monkeypatch):
    db = FakeDB()
    app.dependency_overrides.clear()
    app.dependency_overrides[get_db] = lambda: db
    monkeypatch.setattr(auth_module.httpx, "AsyncClient", FakeSupabaseAuth)
    yield TestClient(app), db
    app.dependency_overrides.clear()


def auth(who):
    return {"Authorization": f"Bearer {who}"}


def sign_in(client, who):
    res = client.get("/api/profiles/me", headers=auth(who))
    assert res.status_code == 200, res.text
    return res.json()


def set_profile(db, who, **changes):
    next(p for p in db.data["profiles"] if p["id"] == USERS[who][0]).update(changes)


def make_professor(client, db):
    sign_in(client, "prof")
    set_profile(db, "prof", role="professor")


def log_moment(client, who="student", **overrides):
    body = {
        "title": "Final presentation",
        "type": "presentation",
        "courseCode": "cs  320",
        "date": "2026-10-07",
        "professorEmail": f"prof@{DOMAIN}",
        **overrides,
    }
    return client.post("/api/moments", json=body, headers=auth(who))


def approval_body(who="prof"):
    return {
        "full_name": USERS[who][1],
        "email": f"{who}@{DOMAIN}",
        "department": "Computer Science",
        "title": "Assistant Professor",
        "reason": "I teach CS 320.",
    }


def test_first_sign_in_creates_one_profile_and_reuses_it(world):
    client, db = world

    first = sign_in(client, "student")
    assert first["role"] == "student"
    assert first["email"] == f"student@{DOMAIN}"
    assert first["firstName"] == "Sam"

    sign_in(client, "student")
    sign_in(client, "student")
    assert len(db.data["profiles"]) == 1


def test_bad_credentials_are_stopped_before_any_data_is_touched(world):
    client, db = world

    assert client.get("/api/profiles/me").status_code in (401, 403)
    assert client.get("/api/profiles/me", headers=auth("expired")).status_code == 401
    assert client.get("/api/profiles/me", headers=auth("outsider")).status_code == 403
    assert client.get("/api/profiles/me", headers=auth("down")).status_code == 503
    assert client.get("/api/courses", headers=auth("outsider")).status_code == 403

    assert db.data["profiles"] == []


def test_professor_approval_flow_unlocks_vouching(world):
    client, db = world
    sign_in(client, "student")
    sign_in(client, "prof")
    sign_in(client, "admin")
    set_profile(db, "admin", is_admin=True)

    assert log_moment(client).status_code == 400

    assert client.post("/approvals", json=approval_body()).status_code == 201
    assert db.data["professor_approvals"][0]["user_id"] == "prof-1"
    assert client.get("/approvals/status", headers=auth("prof")).json()["status"] == "pending"

    assert client.get("/approvals/pending", headers=auth("student")).status_code == 403
    pending = client.get("/approvals/pending", headers=auth("admin")).json()["pending"]
    assert [p["username"] for p in pending] == ["prof"]

    approval_id = pending[0]["id"]
    assert client.post(f"/approvals/{approval_id}/approve", headers=auth("student")).status_code == 403
    assert client.post(f"/approvals/{approval_id}/approve", headers=auth("admin")).status_code == 200
    assert client.post(f"/approvals/{approval_id}/approve", headers=auth("admin")).status_code == 409

    assert client.get("/approvals/status", headers=auth("prof")).json() == {"status": "approved"}
    assert client.get("/api/profiles/me", headers=auth("prof")).json()["role"] == "professor"

    res = log_moment(client)
    assert res.status_code == 201
    assert res.json()["status"] == "pending"
    assert res.json()["professorName"] == "Pat Prof"


def test_rejected_request_keeps_role_and_allows_a_new_request(world):
    client, db = world
    sign_in(client, "prof")
    sign_in(client, "admin")
    set_profile(db, "admin", is_admin=True)

    assert client.post("/approvals", json=approval_body()).status_code == 201
    assert client.post("/approvals", json=approval_body()).status_code == 409

    approval_id = db.data["professor_approvals"][0]["id"]
    assert client.post(f"/approvals/{approval_id}/reject", headers=auth("admin")).status_code == 200

    assert client.get("/api/profiles/me", headers=auth("prof")).json()["role"] == "student"
    assert client.get("/approvals/status", headers=auth("prof")).json() == {"status": "none"}
    assert client.post("/approvals", json=approval_body()).status_code == 201


def test_moments_share_one_course_and_show_up_for_both_sides(world):
    client, db = world
    sign_in(client, "student")
    make_professor(client, db)

    first = log_moment(client, courseCode="cs  320", title="Demo day")
    second = log_moment(client, courseCode="CS 320", title="Office hours", type="meeting")
    assert first.status_code == second.status_code == 201

    assert len(db.data["courses"]) == 1
    assert db.data["courses"][0]["code"] == "CS 320"
    assert db.data["courses"][0]["term"] == "Fall 2026"

    courses = client.get("/api/courses", headers=auth("student")).json()
    assert len(courses) == 1
    assert courses[0]["momentCount"] == 2
    assert [v["name"] for v in courses[0]["vouchers"]] == ["Pat Prof"]

    mine = client.get("/api/moments", headers=auth("student")).json()
    asked = client.get("/api/moments?as=professor", headers=auth("prof")).json()
    assert len(mine) == len(asked) == 2
    assert client.get("/api/moments", headers=auth("prof")).json() == []

    moment_id = first.json()["id"]
    res = client.patch(f"/api/moments/{moment_id}/status", json={"status": "confirmed"}, headers=auth("prof"))
    assert res.status_code == 200
    assert res.json()["status"] == "confirmed"
    stored = next(m for m in db.data["moments"] if m["id"] == moment_id)
    assert stored["confirmed_at"] is not None

    seen = {m["id"]: m["status"] for m in client.get("/api/moments", headers=auth("student")).json()}
    assert seen[moment_id] == "confirmed"

    client.patch(f"/api/moments/{moment_id}/status", json={"status": "pending"}, headers=auth("prof"))
    assert stored["confirmed_at"] is None


def test_only_the_chosen_professor_can_change_a_moment(world):
    client, db = world
    sign_in(client, "student")
    sign_in(client, "other")
    make_professor(client, db)
    moment_id = log_moment(client).json()["id"]
    url = f"/api/moments/{moment_id}/status"

    for who in ("student", "other"):
        assert client.patch(url, json={"status": "confirmed"}, headers=auth(who)).status_code == 404
    assert db.data["moments"][0]["status"] == "pending"

    assert client.patch(url, json={"status": "bogus"}, headers=auth("prof")).status_code == 422
    assert client.patch(url, json={"status": "declined"}, headers=auth("prof")).status_code == 200


def test_logging_a_moment_for_the_wrong_person_creates_nothing(world):
    client, db = world
    sign_in(client, "student")
    sign_in(client, "other")

    assert log_moment(client, professorEmail=f"other@{DOMAIN}").status_code == 400
    assert log_moment(client, professorEmail="prof@gmail.com").status_code == 400
    assert log_moment(client, professorEmail=f"nobody@{DOMAIN}").status_code == 400

    assert db.data["moments"] == []
    assert db.data["courses"] == []


def test_attachment_lifecycle_follows_moment_status(world):
    client, db = world
    sign_in(client, "student")
    sign_in(client, "other")
    make_professor(client, db)
    moment_id = log_moment(client).json()["id"]
    url = f"/api/moments/{moment_id}/attachments"
    png = {"file": ("photo.png", PNG, "image/png")}

    res = client.post(url, files=png, headers=auth("student"))
    assert res.status_code == 201
    assert res.json()["fileName"] == "photo.png"
    assert len(db.storage.files) == 1
    assert len(db.data["moment_attachments"]) == 1

    listed = client.get(url, headers=auth("prof")).json()
    assert listed[0]["url"].startswith("https://signed.example/")
    assert client.post(url, files=png, headers=auth("prof")).status_code == 403
    assert client.get(url, headers=auth("other")).status_code == 404

    attachment_id = listed[0]["id"]
    assert client.delete(f"{url}/{attachment_id}", headers=auth("student")).status_code == 204
    assert db.storage.files == {}
    assert db.data["moment_attachments"] == []

    client.post(url, files=png, headers=auth("student"))
    client.patch(f"/api/moments/{moment_id}/status", json={"status": "confirmed"}, headers=auth("prof"))
    assert client.post(url, files=png, headers=auth("student")).status_code == 409
    remaining = db.data["moment_attachments"][0]["id"]
    assert client.delete(f"{url}/{remaining}", headers=auth("student")).status_code == 409
    assert len(db.storage.files) == 1


def test_attachment_rules_hold_end_to_end(world):
    client, db = world
    sign_in(client, "student")
    make_professor(client, db)
    url = f"/api/moments/{log_moment(client).json()['id']}/attachments"

    fake = {"file": ("virus.png", b"MZ\x90\x00" + b"0" * 50, "image/png")}
    assert client.post(url, files=fake, headers=auth("student")).status_code == 415
    assert db.storage.files == {} and db.data["moment_attachments"] == []

    for _ in range(5):
        assert client.post(url, files={"file": ("p.png", PNG, "image/png")}, headers=auth("student")).status_code == 201
    assert client.post(url, files={"file": ("p.png", PNG, "image/png")}, headers=auth("student")).status_code == 400
