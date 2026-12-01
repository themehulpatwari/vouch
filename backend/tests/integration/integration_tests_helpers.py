from routes.auth import UNIVERSITY_EMAIL_DOMAIN as DOMAIN

USERS = {
    "student": ("student-1", "Sam Student"),
    "prof": ("prof-1", "Pat Prof"),
    "admin": ("admin-1", "Alex Admin"),
    "other": ("other-1", "Olive Other"),
}

def auth(who):
    return {"Authorization": f"Bearer {who}"}

def sign_in(client, who):
    response = client.get("/api/profiles/me", headers=auth(who))
    assert response.status_code ==200, response.text
    return response.json()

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