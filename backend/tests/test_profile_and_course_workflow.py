from .integration.integration_tests_helpers import (
    auth,
    log_moment,
    make_professor,
    set_profile,
    sign_in,
)
from .test_integration import world


def test_profile_edits_are_visible_on_a_new_read(world):
    client, _ = world
    sign_in(client, "student")
    headers = auth("student")
    updates = {"major": "Computer Science", "bio": "Doing 230"}

    saved = client.patch("/api/profiles/me", json=updates, headers=headers)
    assert saved.status_code == 200

    fetched = client.get("/api/profiles/me", headers=headers)
    assert fetched.status_code == 200

    profile = fetched.json()
    assert profile["major"] == updates["major"]
    assert profile["bio"] == updates["bio"]


def test_profile_visibility_follows_assignment_and_review_status(world):
    client, db = world
    student = sign_in(client, "student")
    make_professor(client, db)
    sign_in(client, "other")
    set_profile(db, "other", role="professor")

    email = student["email"]
    share_token = student["shareToken"]
    professor_url = f"/api/profiles/students/{email}"
    public_url = f"/api/profiles/public/{share_token}"
    professor_headers = auth("prof")

    before_assignment = client.get(professor_url, headers=professor_headers)
    assert before_assignment.status_code == 404

    pending = log_moment(client, title="Pending moment")
    assert pending.status_code == 201

    confirmed = log_moment(client, title="Confirmed moment")
    assert confirmed.status_code == 201
    confirmed_id = confirmed.json()["id"]

    review = client.patch(
        f"/api/moments/{confirmed_id}/status",
        json={"status": "confirmed"},
        headers=professor_headers,
    )
    assert review.status_code == 200

    assigned = client.get(professor_url, headers=professor_headers)
    assert assigned.status_code == 200
    assigned_profile = assigned.json()
    assert assigned_profile["email"] == email

    assigned_moments = assigned_profile["moments"]
    assert len(assigned_moments) == 1
    assert assigned_moments[0]["id"] == confirmed_id

    unassigned = client.get(professor_url, headers=auth("other"))
    assert unassigned.status_code == 404

    public = client.get(public_url)
    assert public.status_code == 200
    public_profile = public.json()
    assert "email" not in public_profile

    public_moments = public_profile["moments"]
    assert len(public_moments) == 1
    assert public_moments[0]["id"] == confirmed_id


def test_logging_a_moment_reuses_a_manually_created_course(world):
    client, db = world
    sign_in(client, "student")
    make_professor(client, db)
    headers = auth("student")

    course_response = client.post(
        "/api/courses",
        json={
            "code": "CS 320",
            "name": "software engineering",
            "term": "Fall 1993",
        },
        headers=headers,
    )
    assert course_response.status_code == 201
    course = course_response.json()
    assert course["momentCount"] == 0

    created = log_moment(client, courseCode="CS 320")
    assert created.status_code == 201
    assert created.json()["courseCode"] == "CS 320"

    response = client.get("/api/courses", headers=headers)
    assert response.status_code == 200
    courses = response.json()
    assert len(courses) == 1

    updated_course = courses[0]
    assert updated_course["id"] == course["id"]
    assert updated_course["name"] == "software engineering"
    assert updated_course["momentCount"] == 1