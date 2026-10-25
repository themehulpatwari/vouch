import httpx
import pytest
from fastapi.testclient import TestClient

from main import app
from routes import auth

client = TestClient(app)

TOKEN_HEADER = {"Authorization": "Bearer test-token"}


def mock_supabase(monkeypatch, handler):
    """Send the router's calls to Supabase to `handler` instead of the network."""
    real_client = httpx.AsyncClient

    def fake_client(**kwargs):
        return real_client(transport=httpx.MockTransport(handler), **kwargs)

    monkeypatch.setattr(auth.httpx, "AsyncClient", fake_client)


def supabase_user(email, **metadata):
    def handler(request):
        assert request.url.path == "/auth/v1/user"
        assert request.headers["Authorization"] == "Bearer test-token"
        return httpx.Response(200, json={"id": "user-1", "email": email, "user_metadata": metadata})

    return handler


def test_me_returns_university_user(monkeypatch):
    mock_supabase(
        monkeypatch,
        supabase_user("Dat@UMass.edu", full_name="Dat Nguyen", avatar_url="https://img/dat.png"),
    )

    res = client.get("/auth/me", headers=TOKEN_HEADER)

    assert res.status_code == 200
    assert res.json() == {
        "user": {
            "id": "user-1",
            "email": "dat@umass.edu",
            "name": "Dat Nguyen",
            "avatar_url": "https://img/dat.png",
        }
    }


def test_me_falls_back_to_email_for_name(monkeypatch):
    mock_supabase(monkeypatch, supabase_user("dnguyen@umass.edu"))

    res = client.get("/auth/me", headers=TOKEN_HEADER)

    assert res.status_code == 200
    assert res.json()["user"]["name"] == "dnguyen"
    assert res.json()["user"]["avatar_url"] is None


def test_me_rejects_other_email_domains(monkeypatch):
    mock_supabase(monkeypatch, supabase_user("someone@gmail.com"))

    res = client.get("/auth/me", headers=TOKEN_HEADER)

    assert res.status_code == 403
    assert res.json() == {"detail": "A university email address is required"}


def test_me_rejects_invalid_token(monkeypatch):
    mock_supabase(monkeypatch, lambda request: httpx.Response(401, json={"msg": "bad jwt"}))

    res = client.get("/auth/me", headers=TOKEN_HEADER)

    assert res.status_code == 401
    assert res.json() == {"detail": "Invalid or expired access token"}


def test_me_reports_supabase_outage(monkeypatch):
    def handler(request):
        raise httpx.ConnectError("unreachable", request=request)

    mock_supabase(monkeypatch, handler)

    res = client.get("/auth/me", headers=TOKEN_HEADER)

    assert res.status_code == 503


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Basic abc"}])
def test_me_requires_bearer_token(headers):
    res = client.get("/auth/me", headers=headers)

    assert res.status_code == 401
    assert res.json() == {"detail": "Not authenticated"}
