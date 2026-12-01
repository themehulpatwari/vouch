from .integration.integration_tests_helpers import (auth, log_moment, make_professor, sign_in)

from .test_integration import world

def test_professor_sees_the_edited_moment(world):
    client, db = world
    sign_in(client, "student")
    make_professor(client, db)

    created = log_moment(client)
    assert created.status_code == 201
    moment_id = created.json()["id"]
    url=f"/api/moments/{moment_id}"

    for status in ("pending", "confirmed", "declined"):
        if status != "pending":
            review = client.patch(
                f"{url}/status",
                json={"status": status},
                headers=auth("prof"),
            )
            assert review.status_code == 200
            assert review.json()["status"] == status

        new_title = f"edited {status} moement"

        edited=client.patch(url, json={"title": new_title}, headers=auth("student"))
        assert edited.status_code==200

        response = client.get("/api/moments?as=professor", headers=auth("prof"))
        assert response.status_code==200

        moments=response.json()
        assert len(moments)==1
        assert moments[0]["id"] == moment_id
        assert moments[0]["title"] == new_title
        assert moments[0]["status"] == "pending"
        assert db.data["moments"][0]["confirmed_at"] is None