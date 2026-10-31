from unittest.mock import MagicMock
from main import app
from fastapi.testclient import TestClient
from routes.auth import get_current_user
from db import get_db
from routes.profiles import first_name
client = TestClient(app)

USER = {"id": "u1", "email": "dnguyen@umass.edu", "full_name": "Dat Nguyen", "avatar_url": None}
PROFILE = {
    "id": "u1",
    "role": "student",
    "email": "dnguyen@umass.edu",
    "full_name": "Dat Nguyen",
    "avatar_url": None,
    "major": None,
    "grad_year": 2027,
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
    assert res.json()["gradYear"] == 2027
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
