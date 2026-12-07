import json
import os
import shutil
import struct
import subprocess
import zlib
from dataclasses import dataclass
from pathlib import Path
from types import SimpleNamespace
from urllib.parse import urlparse
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient
from supabase import create_client

import emails
import routes.auth as auth_module
from db import get_db
from main import app

BACKEND_DIR = Path(__file__).resolve().parents[2]
BUCKET = "moment-attachments"
PASSWORD = "Vouch-test-password-1!"
LOCAL_HOSTS = {"127.0.0.1", "localhost", "::1"}
EMAIL_DOMAIN = auth_module.UNIVERSITY_EMAIL_DOMAIN

REQUIRED_COLUMNS = {
    "profiles": "id, role, is_admin, share_token",
    "courses": "id",
    "moments": "id, status, confirmed_at",
    "moment_attachments": "id, storage_path",
    "moment_comments": "id, author_id",
    "professor_approvals": "id, status, reviewed_by",
}


@dataclass(frozen=True)
class LiveConfig:
    url: str
    publishable_key: str
    secret_key: str


def _unavailable(reason: str):
    if os.environ.get("REQUIRE_LIVE_SUPABASE") == "1":
        pytest.fail(reason, pytrace=False)
    pytest.skip(reason)


def _cli_status() -> dict:
    if shutil.which("supabase") is None:
        return {}
    try:
        result = subprocess.run(
            ["supabase", "status", "-o", "json"],
            cwd=BACKEND_DIR,
            capture_output=True,
            text=True,
            timeout=60,
        )
    except (OSError, subprocess.TimeoutExpired):
        return {}
    start = result.stdout.find("{")
    if result.returncode != 0 or start == -1:
        return {}
    try:
        return json.loads(result.stdout[start:])
    except json.JSONDecodeError:
        return {}


def _load_config() -> LiveConfig:
    url = os.environ.get("TEST_SUPABASE_URL", "")
    publishable = os.environ.get("TEST_SUPABASE_PUBLISHABLE_KEY", "")
    secret = os.environ.get("TEST_SUPABASE_SECRET_KEY", "")
    if not (url and publishable and secret):
        status = _cli_status()
        url = url or status.get("API_URL", "")
        publishable = publishable or status.get("PUBLISHABLE_KEY") or status.get("ANON_KEY", "")
        secret = secret or status.get("SECRET_KEY") or status.get("SERVICE_ROLE_KEY", "")
    if not (url and publishable and secret):
        _unavailable(
            "Local Supabase isn't running. Run `supabase start` in backend/ "
            "(or set TEST_SUPABASE_URL, TEST_SUPABASE_PUBLISHABLE_KEY and TEST_SUPABASE_SECRET_KEY)."
        )

    url = url.rstrip("/")
    if urlparse(url).hostname not in LOCAL_HOSTS:
        pytest.fail(
            f"Refusing to run: {url} is not a local Supabase. These tests create and delete users and data.",
            pytrace=False,
        )
    return LiveConfig(url, publishable, secret)


def _check_schema(db) -> None:
    for table, columns in REQUIRED_COLUMNS.items():
        try:
            db.table(table).select(columns).limit(1).execute()
        except Exception as error:
            pytest.fail(
                f"The local database doesn't match backend/supabase/migrations "
                f"(table {table}: {error}). Run `supabase db reset` in backend/.",
                pytrace=False,
            )
    try:
        db.storage.get_bucket(BUCKET)
    except Exception as error:
        pytest.fail(
            f"Storage bucket '{BUCKET}' is missing ({error}). Run `supabase db reset` in backend/.",
            pytrace=False,
        )


@pytest.fixture(scope="session")
def live():
    config = _load_config()
    try:
        httpx.get(f"{config.url}/auth/v1/health", headers={"apikey": config.publishable_key}, timeout=5)
    except httpx.RequestError as error:
        _unavailable(f"Can't reach local Supabase at {config.url} ({error}). Run `supabase start` in backend/.")
    db = create_client(config.url, config.secret_key)
    _check_schema(db)
    return SimpleNamespace(config=config, db=db)


@pytest.fixture
def db(live):
    return live.db


@dataclass(frozen=True)
class Account:
    id: str
    email: str
    name: str
    token: str


def _list_stored_paths(db, moment_id: str) -> set[str]:
    items = db.storage.from_(BUCKET).list(moment_id)
    return {
        f"{moment_id}/{item['name']}"
        for item in items
        if item.get("name") and item["name"] != ".emptyFolderPlaceholder"
    }


def purge_storage_folder(db, moment_id: str) -> None:
    try:
        paths = _list_stored_paths(db, moment_id)
        if paths:
            db.storage.from_(BUCKET).remove(sorted(paths))
    except Exception:
        pass


class AccountPool:

    def __init__(self, live):
        self.live = live
        self.run_id = uuid4().hex[:8]
        self.cache: dict[str, Account] = {}
        self.user_ids: list[str] = []
        self.emails: list[str] = []

    def new_email(self, label: str) -> str:
        email = f"vouchtest-{self.run_id}-{label}-{uuid4().hex[:6]}@{EMAIL_DOMAIN}"
        self.emails.append(email)
        return email

    def create(self, label, *, role="student", name=None, is_admin=False, email=None) -> Account:
        db = self.live.db
        if email is None:
            email = self.new_email(label)
        elif email not in self.emails:
            self.emails.append(email)
        name = name or "Test " + label.replace("-", " ").replace("_", " ").title()

        created = db.auth.admin.create_user(
            {
                "email": email,
                "password": PASSWORD,
                "email_confirm": True,
                "user_metadata": {"full_name": name},
            }
        )
        user_id = str(created.user.id)
        self.user_ids.append(user_id)

        changes = {}
        if role != "student":
            changes["role"] = role
        if is_admin:
            changes["is_admin"] = True
        if changes:
            db.table("profiles").update(changes).eq("id", user_id).execute()

        return Account(user_id, email, name, self._sign_in(email))

    def get(self, label, **kwargs) -> Account:
        if label not in self.cache:
            self.cache[label] = self.create(label, **kwargs)
        return self.cache[label]

    def _sign_in(self, email: str) -> str:
        config = self.live.config
        response = httpx.post(
            f"{config.url}/auth/v1/token",
            params={"grant_type": "password"},
            headers={"apikey": config.publishable_key},
            json={"email": email, "password": PASSWORD},
            timeout=15,
        )
        if response.status_code == 429:
            pytest.fail(
                "Local Supabase Auth rate-limited the test sign-ins. Wait five minutes, or raise "
                "[auth.rate_limit] sign_in_sign_ups in supabase/config.toml and restart Supabase.",
                pytrace=False,
            )
        if response.status_code != 200:
            pytest.fail(f"Couldn't sign in test user {email}: {response.status_code} {response.text}", pytrace=False)
        return response.json()["access_token"]

    def close(self) -> None:
        db = self.live.db
        if self.user_ids:
            moments = db.table("moments").select("id").in_("student_id", self.user_ids).execute().data
            for moment in moments:
                purge_storage_folder(db, moment["id"])
        if self.emails:
            db.table("professor_approvals").delete().in_("email", self.emails).execute()
        for user_id in self.user_ids:
            try:
                db.auth.admin.delete_user(user_id)
            except Exception:
                pass


@pytest.fixture(scope="session")
def pool(live):
    accounts = AccountPool(live)
    yield accounts
    accounts.close()


class Actor:

    def __init__(self, client: TestClient, account: Account):
        self._client = client
        self.id = account.id
        self.email = account.email
        self.name = account.name
        self.token = account.token

    def request(self, method: str, url: str, **kwargs):
        headers = {"Authorization": f"Bearer {self.token}", **kwargs.pop("headers", {})}
        return self._client.request(method, url, headers=headers, **kwargs)

    def get(self, url, **kwargs):
        return self.request("GET", url, **kwargs)

    def post(self, url, **kwargs):
        return self.request("POST", url, **kwargs)

    def patch(self, url, **kwargs):
        return self.request("PATCH", url, **kwargs)

    def delete(self, url, **kwargs):
        return self.request("DELETE", url, **kwargs)


@pytest.fixture
def client(live, monkeypatch):
    monkeypatch.setattr(auth_module, "SUPABASE_URL", live.config.url)
    monkeypatch.setattr(auth_module, "SUPABASE_KEY", live.config.publishable_key)
    app.dependency_overrides[get_db] = lambda: live.db
    return TestClient(app)


@pytest.fixture
def student(client, pool):
    return Actor(client, pool.get("student", name="Sam Student"))


@pytest.fixture
def professor(client, pool):
    return Actor(client, pool.get("professor", role="professor", name="Pat Professor"))


@pytest.fixture
def other(client, pool):
    return Actor(client, pool.get("other", name="Olive Other"))


@pytest.fixture
def other_professor(client, pool):
    return Actor(client, pool.get("other-professor", role="professor", name="Percy Other-Professor"))


@pytest.fixture
def admin(client, pool):
    return Actor(client, pool.get("admin", is_admin=True, name="Alex Admin"))


@pytest.fixture
def make_user(client, pool):

    def make(label="user", **kwargs) -> Actor:
        return Actor(client, pool.create(label, **kwargs))

    return make


@pytest.fixture
def unique_email(pool):
    return pool.new_email


@pytest.fixture
def created_moment_ids(live):
    ids: list[str] = []
    yield ids
    for moment_id in ids:
        purge_storage_folder(live.db, moment_id)
        live.db.table("moments").delete().eq("id", moment_id).execute()


@pytest.fixture
def new_moment(created_moment_ids):

    def make(owner: Actor, voucher: Actor, **overrides) -> dict:
        body = {
            "title": f"Test moment {uuid4().hex[:8]}",
            "type": "presentation",
            "courseCode": "CS 320",
            "date": "2026-10-07",
            "professorEmail": voucher.email,
            **overrides,
        }
        response = owner.post("/api/moments", json=body)
        if response.status_code != 201:
            pytest.fail(f"Couldn't log a test moment: {response.status_code} {response.text}", pytrace=False)
        moment = response.json()
        created_moment_ids.append(moment["id"])
        return moment

    return make


@pytest.fixture
def rows(db):

    def fetch(table: str, columns: str = "*", **filters) -> list[dict]:
        query = db.table(table).select(columns)
        for column, value in filters.items():
            query = query.eq(column, value)
        return query.execute().data

    return fetch


@pytest.fixture
def stored_files(db):
    return lambda moment_id: _list_stored_paths(db, moment_id)


@pytest.fixture
def download(live):

    def fetch(url: str) -> httpx.Response:
        if url.startswith("/"):
            url = f"{live.config.url}/storage/v1{url}"
        return httpx.get(url, timeout=30)

    return fetch


@pytest.fixture
def make_png():

    def chunk(tag: bytes, data: bytes) -> bytes:
        body = tag + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)

    def make(size: int = 16) -> bytes:
        raw = b"".join(b"\x00" + os.urandom(size * 3) for _ in range(size))
        return (
            b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw))
            + chunk(b"IEND", b"")
        )

    return make


@pytest.fixture(autouse=True)
def sent_emails(monkeypatch):
    sent: list[dict] = []

    def fake_send_email(to, subject, body_html):
        sent.append({"to": list(to), "subject": subject, "body": body_html})
        return True

    monkeypatch.setattr(emails, "send_email", fake_send_email)
    return sent
