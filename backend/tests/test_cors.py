from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_frontend_can_call_the_api():
    res = client.options(
        "/auth/me",
        headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "GET"},
    )

    assert res.status_code == 200
    assert res.headers["access-control-allow-origin"] == "http://localhost:3000"


def test_other_websites_cannot_call_the_api():
    res = client.options(
        "/auth/me",
        headers={"Origin": "https://example.com", "Access-Control-Request-Method": "GET"},
    )

    assert res.status_code == 400
