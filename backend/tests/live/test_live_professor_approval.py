def approval_body(email, name):
    return {
        "full_name": name,
        "email": email,
        "department": "Computer Science",
        "title": "Assistant Professor",
        "reason": "I teach CS 320.",
    }


def moment_body(professor_email):
    return {
        "title": "Final presentation",
        "type": "presentation",
        "courseCode": "CS 320",
        "date": "2026-10-07",
        "professorEmail": professor_email,
    }


def test_admin_approval_makes_a_professor_that_students_can_pick(
    client, student, admin, make_user, new_moment, rows, sent_emails
):
    candidate = make_user("candidate", name="Casey Candidate")
    body = approval_body(candidate.email, candidate.name)

    res = student.post("/api/moments", json=moment_body(candidate.email))
    assert res.status_code == 400, res.text

    first = client.post("/approvals", json=body)
    assert first.status_code == 201, first.text
    approval_id = first.json()["id"]
    assert first.json()["status"] == "pending"
    assert first.json()["user_id"] == candidate.id

    assert client.post("/approvals", json=body).status_code == 409
    assert client.post("/approvals", json={**body, "email": candidate.email.upper()}).status_code == 409
    assert len(rows("professor_approvals", "id", email=candidate.email, status="pending")) == 1

    notices = [m for m in sent_emails if "access request" in m["subject"].lower()]
    assert len(notices) == 1
    assert admin.email in notices[0]["to"]

    assert candidate.get("/approvals/status").json()["status"] == "pending"
    assert candidate.get("/api/profiles/me").json()["role"] == "student"

    assert student.get("/approvals/pending").status_code == 403
    queue = admin.get("/approvals/pending").json()["pending"]
    assert approval_id in [item["id"] for item in queue]
    for who in (student, candidate):
        assert who.post(f"/approvals/{approval_id}/approve").status_code == 403
    assert rows("professor_approvals", "status", id=approval_id) == [{"status": "pending"}]

    res = admin.post(f"/approvals/{approval_id}/approve")
    assert res.status_code == 200, res.text
    approval = res.json()["approval"]
    assert approval["status"] == "approved"
    assert approval["reviewed_by"] == admin.id
    assert approval["reviewed_at"] is not None

    assert admin.post(f"/approvals/{approval_id}/approve").status_code == 409
    assert admin.post(f"/approvals/{approval_id}/reject").status_code == 409
    assert client.post("/approvals", json=body).status_code == 409

    assert candidate.get("/api/profiles/me").json()["role"] == "professor"
    assert candidate.get("/approvals/status").json() == {"status": "approved"}
    assert rows("profiles", "role", id=candidate.id) == [{"role": "professor"}]
    assert any(m["to"] == [candidate.email] and "approved" in m["subject"].lower() for m in sent_emails)

    moment = new_moment(student, candidate)
    assert moment["professorName"] == candidate.name
    asked = candidate.get("/api/moments", params={"as": "professor"}).json()
    assert moment["id"] in [m["id"] for m in asked]


def test_approving_before_first_sign_in_makes_the_account_a_professor_on_sign_up(
    client, admin, make_user, unique_email, rows
):
    email = unique_email("newcomer")
    created = client.post("/approvals", json=approval_body(email, "Nia Newcomer"))
    assert created.status_code == 201, created.text
    assert created.json()["user_id"] is None
    approval_id = created.json()["id"]

    assert admin.post(f"/approvals/{approval_id}/approve").status_code == 200
    assert rows("profiles", "id", email=email) == []

    newcomer = make_user("newcomer", name="Nia Newcomer", email=email)
    assert newcomer.get("/api/profiles/me").json()["role"] == "professor"
    assert newcomer.get("/approvals/status").json() == {"status": "approved"}
    assert rows("professor_approvals", "user_id, status", id=approval_id) == [
        {"user_id": newcomer.id, "status": "approved"}
    ]


def test_rejected_request_keeps_the_student_role_and_can_be_resubmitted(client, admin, make_user, sent_emails):
    candidate = make_user("rejected-candidate")
    body = approval_body(candidate.email, candidate.name)

    first = client.post("/approvals", json=body)
    assert first.status_code == 201, first.text
    assert candidate.get("/approvals/status").json()["status"] == "pending"

    res = admin.post(f"/approvals/{first.json()['id']}/reject")
    assert res.status_code == 200, res.text
    assert res.json()["approval"]["status"] == "rejected"
    assert any(m["to"] == [candidate.email] and "access request" in m["subject"].lower() for m in sent_emails)

    assert candidate.get("/api/profiles/me").json()["role"] == "student"
    assert candidate.get("/approvals/status").json() == {"status": "none"}

    again = client.post("/approvals", json=body)
    assert again.status_code == 201, again.text
    assert again.json()["id"] != first.json()["id"]


def test_requests_need_a_university_email(client, rows):
    res = client.post("/approvals", json=approval_body("someone@gmail.com", "Gail Gmail"))
    assert res.status_code == 403
    assert rows("professor_approvals", "id", email="someone@gmail.com") == []
