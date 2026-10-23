from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_ping():
    res = client.get("/api/example/ping")
    assert res.status_code == 200
    assert res.json() == {"message": "pong"}


def test_echo_returns_message():
    res = client.post("/api/example/echo", json={"message": "hi"})
    assert res.status_code == 200
    assert res.json() == {"message": "hi"}


def test_echo_rejects_missing_message():
    res = client.post("/api/example/echo", json={})
    assert res.status_code == 422
