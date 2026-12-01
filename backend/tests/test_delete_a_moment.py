from .integration.integration_tests_helpers import auth, log_moment, make_professor, sign_in
from .test_integration import world

def test_owner_deletes_only_the_selected_moment(world):
    client, db = world
    sign_in(client, "student")
    make_professor(client, db)

    kept = log_moment(client, title="moment kepe this one")

    assert kept.status_code == 201
    kept_id = kept.json()["id"]

    for status in ("pending", "confirmed", "declined"): 
        created = log_moment(client, title=f"Delete {status} moment")
        
        assert created.status_code == 201
        
        url = f"/api/moments/{created.json()["id"]}"

        if status != "pending":
            review = client.patch(
                f"{url}/status",
                json={"status": status},
                headers=auth("prof")
            )
        
            assert review.status_code ==200
            assert review.json()["status"] == status

        deleted = client.delete(url, headers=auth("student"))
        assert deleted.status_code == 204, f"can't delete a {status} moment"
        assert deleted.content == b""

        for user, side in [("student", "student"), ("prof", "professor")]:
            moments = client.get("/api/moments", params={"as": side}, headers=auth(user))

            assert moments.status_code == 200
            assert [moment["id"] for moment in moments.json()] == [kept_id]