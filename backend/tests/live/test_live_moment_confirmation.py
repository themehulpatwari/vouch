from uuid import uuid4


def test_professor_confirms_and_student_sees_status_and_notification(
    student, professor, other, other_professor, new_moment, rows, sent_emails
):
    moment = new_moment(student, professor)
    moment_id = moment["id"]
    url = f"/api/moments/{moment_id}/status"
    assert moment["status"] == "pending"
    assert moment["professorEmail"] == professor.email

    for who in (student, other, other_professor):
        res = who.patch(url, json={"status": "confirmed"})
        assert res.status_code == 404, f"{who.email}: {res.text}"
    assert rows("moments", "status, confirmed_at", id=moment_id) == [{"status": "pending", "confirmed_at": None}]
    assert sent_emails == []

    res = professor.patch(url, json={"status": "confirmed"})
    assert res.status_code == 200, res.text
    assert res.json()["status"] == "confirmed"
    stored = rows("moments", "status, confirmed_at", id=moment_id)[0]
    assert stored["status"] == "confirmed"
    assert stored["confirmed_at"] is not None

    mine = {m["id"]: m for m in student.get("/api/moments").json()}
    assert mine[moment_id]["status"] == "confirmed"
    asked = {m["id"]: m for m in professor.get("/api/moments", params={"as": "professor"}).json()}
    assert asked[moment_id]["status"] == "confirmed"

    assert len(sent_emails) == 1
    notice = sent_emails[0]
    assert notice["to"] == [student.email]
    assert "approved" in notice["subject"].lower()
    assert moment["title"] in notice["body"]


def test_declining_or_undoing_does_not_send_the_approval_email(student, professor, new_moment, rows, sent_emails):
    moment_id = new_moment(student, professor)["id"]
    url = f"/api/moments/{moment_id}/status"

    assert professor.patch(url, json={"status": "declined"}).status_code == 200
    assert rows("moments", "status, confirmed_at", id=moment_id) == [{"status": "declined", "confirmed_at": None}]
    seen = {m["id"]: m["status"] for m in student.get("/api/moments").json()}
    assert seen[moment_id] == "declined"
    assert sent_emails == []

    assert professor.patch(url, json={"status": "confirmed"}).status_code == 200
    assert len(sent_emails) == 1

    assert professor.patch(url, json={"status": "pending"}).status_code == 200
    assert rows("moments", "status, confirmed_at", id=moment_id) == [{"status": "pending", "confirmed_at": None}]
    seen = {m["id"]: m["status"] for m in student.get("/api/moments").json()}
    assert seen[moment_id] == "pending"
    assert len(sent_emails) == 1


def test_status_endpoint_rejects_bad_requests(client, student, professor, new_moment):
    moment_id = new_moment(student, professor)["id"]
    url = f"/api/moments/{moment_id}/status"

    assert client.patch(url, json={"status": "confirmed"}).status_code in (401, 403)
    assert professor.patch(url, json={"status": "bogus"}).status_code == 422
    assert professor.patch("/api/moments/not-a-uuid/status", json={"status": "confirmed"}).status_code == 422
    assert professor.patch(f"/api/moments/{uuid4()}/status", json={"status": "confirmed"}).status_code == 404


def test_editing_a_confirmed_moment_sends_it_back_to_pending(student, professor, new_moment, rows):
    moment = new_moment(student, professor)
    moment_id = moment["id"]
    url = f"/api/moments/{moment_id}"
    assert professor.patch(f"{url}/status", json={"status": "confirmed"}).status_code == 200

    res = student.patch(url, json={"title": moment["title"]})
    assert res.status_code == 200, res.text
    assert res.json()["status"] == "confirmed"

    res = student.patch(url, json={"title": f"{moment['title']} (edited)"})
    assert res.status_code == 200, res.text
    assert res.json()["status"] == "pending"
    assert rows("moments", "status, confirmed_at", id=moment_id) == [{"status": "pending", "confirmed_at": None}]
