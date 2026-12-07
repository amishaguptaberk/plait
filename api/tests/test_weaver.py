import json

import psycopg
import pytest

from plait.app import app, get_model
from plait.model_client import ModelBadResponse, NoCredentialClient, ScriptedModelClient
from plait.seed import AMISHA_ID, DIANE_ID, JORDAN_ID
from plait.worker import process_pending_jobs
from tests.test_documents_upload import upload

pytestmark = pytest.mark.usefixtures("clean_documents")

NOT_YET = ["goals", "why", "constraints", "preferred_support", "preferences", "pain", "self_reported_score"]
BRIEF_UNAVAILABLE = "No model credential is configured, so a brief can't be drafted."
CITATION_FAILURE = "The brief cited observations that don't exist, so it wasn't saved."


@pytest.fixture(autouse=True)
def clean_weaver_tables(database_url):
    def wipe():
        with psycopg.connect(database_url) as conn:
            conn.execute("delete from review_notes")
            conn.execute("delete from ai_suggestions")
            conn.execute("delete from observations")

    wipe()
    yield
    wipe()


@pytest.fixture
def confirmed(diane_client, store, database_url):
    """Panel 1 extracted: ferritin accepted, HDL left pending. Returns (ferritin obs, pending cand)."""
    r = upload(diane_client, name="private_name_panel.pdf", source="lab_panel_1.pdf")
    assert r.status_code == 201
    doc_id = r.json()["id"]
    assert process_pending_jobs(database_url, store=store) == 1
    cands = {c["metric_id"]: c for c in diane_client.get(f"/api/documents/{doc_id}/candidates").json()["candidates"]}
    r = diane_client.post(f"/api/candidates/{cands['ferritin']['id']}/accept")
    assert r.status_code == 201
    return r.json(), cands["hdl"]


def points_for(*ids):
    return {"summary": "Ferritin is on record.", "points": [{"text": "Ferritin 42 ng/mL.", "observation_ids": list(ids)}]}


def note_count(database_url):
    with psycopg.connect(database_url) as conn:
        return conn.execute("select count(*) from review_notes").fetchone()[0]


def stored_suggestions(database_url):
    with psycopg.connect(database_url) as conn:
        return conn.execute("select count(*) from ai_suggestions").fetchone()[0]


@pytest.fixture
def foreign_observation(store, database_url, make_member):
    """A confirmed observation that belongs to another member. Returns its id."""
    member_id, client = make_member("member", "Other Member")
    r = upload(client, member_id=member_id, name="other.pdf", source="lab_panel_2.pdf")
    assert r.status_code == 201
    assert process_pending_jobs(database_url, store=store) == 1
    cand = client.get(f"/api/documents/{r.json()['id']}/candidates").json()["candidates"][0]
    r = client.post(f"/api/candidates/{cand['id']}/accept")
    assert r.status_code == 201
    yield r.json()["id"]
    with psycopg.connect(database_url) as conn:  # confirmed_by has no cascade
        conn.execute("delete from observations where member_id = %s", (member_id,))


# 1
def test_jordan_lists_only_assigned_members(jordan_client, make_member, database_url):
    make_member("member", "Unassigned Person")
    other_weaver, other_weaver_client = make_member("weaver", "Other Weaver")
    other_member, _ = make_member("member", "Their Member")
    with psycopg.connect(database_url) as conn:
        conn.execute(
            "insert into weaver_assignments (weaver_id, member_id) values (%s, %s)", (other_weaver, other_member)
        )
    r = jordan_client.get("/api/weaver/members")
    assert r.status_code == 200
    assert r.json() == {"members": [{"id": str(DIANE_ID), "display_name": "Diane"}]}
    assert r.headers["X-Plait-Demo-Data"] == "synthetic"
    theirs = other_weaver_client.get("/api/weaver/members").json()["members"]
    assert theirs == [{"id": str(other_member), "display_name": "Their Member"}]


def test_member_cannot_list_weaver_members(diane_client):
    assert diane_client.get("/api/weaver/members").status_code == 403


# 2
def test_overview_has_confirmed_observation_with_source_and_no_candidates(jordan_client, confirmed):
    obs, pending = confirmed
    r = jordan_client.get(f"/api/members/{DIANE_ID}/overview")
    assert r.status_code == 200
    body = r.json()
    assert body["member"] == {"id": str(DIANE_ID), "display_name": "Diane"}
    assert body["not_yet_available"] == NOT_YET
    for key in NOT_YET:
        assert body[key] is None
    assert [o["id"] for o in body["observations"]] == [obs["id"]]
    o = body["observations"][0]
    assert o["metric_id"] == "ferritin"
    assert o["value"] == 42
    assert o["source_link"] == f"/api/documents/{obs['document_id']}/pages/{obs['page']}/preview"
    assert o["simulated"] is False
    assert pending["id"] not in json.dumps(body)
    assert r.headers["X-Plait-Demo-Data"] == "synthetic"


def test_member_reads_her_own_overview(diane_client, confirmed):
    assert diane_client.get(f"/api/members/{DIANE_ID}/overview").status_code == 200


# 3
def test_note_lifecycle_and_permissions(jordan_client, diane_client, database_url):
    r = jordan_client.post(f"/api/members/{DIANE_ID}/notes", json={"body": "First note"})
    assert r.status_code == 201
    first = r.json()
    assert first["author_id"] == str(JORDAN_ID)
    assert first["author_name"] == "Jordan"
    assert first["member_id"] == str(DIANE_ID)
    assert first["body"] == "First note"
    assert first["created_at"] and first["edited_at"] is None
    jordan_client.post(f"/api/members/{DIANE_ID}/notes", json={"body": "Second note"})

    for client in (jordan_client, diane_client):
        notes = client.get(f"/api/members/{DIANE_ID}/notes").json()["notes"]
        assert [n["body"] for n in notes] == ["Second note", "First note"]

    r = jordan_client.patch(f"/api/notes/{first['id']}", json={"body": "First note, revised"})
    assert r.status_code == 200
    assert r.json()["body"] == "First note, revised"
    assert r.json()["edited_at"] is not None

    assert diane_client.patch(f"/api/notes/{first['id']}", json={"body": "Mine now"}).status_code == 403
    assert diane_client.post(f"/api/members/{DIANE_ID}/notes", json={"body": "hi"}).status_code == 403
    assert note_count(database_url) == 2


@pytest.mark.parametrize("body,status", [("", 422), ("x" * 4001, 422), ("x" * 4000, 201), ("x", 201)])
def test_note_length_bounds(jordan_client, body, status):
    assert jordan_client.post(f"/api/members/{DIANE_ID}/notes", json={"body": body}).status_code == status


def test_note_edit_length_bounds(jordan_client):
    note = jordan_client.post(f"/api/members/{DIANE_ID}/notes", json={"body": "ok"}).json()
    assert jordan_client.patch(f"/api/notes/{note['id']}", json={"body": ""}).status_code == 422
    assert jordan_client.patch(f"/api/notes/{note['id']}", json={"body": "y" * 4001}).status_code == 422


def test_editing_an_invisible_note_is_404(jordan_client, make_member):
    note = jordan_client.post(f"/api/members/{DIANE_ID}/notes", json={"body": "ok"}).json()
    _, stranger = make_member("weaver")
    assert stranger.patch(f"/api/notes/{note['id']}", json={"body": "no"}).status_code == 404
    assert jordan_client.patch("/api/notes/00000000-0000-4000-8000-0000000000ff", json={"body": "no"}).status_code == 404


# 4
@pytest.mark.parametrize("who", ["amisha", "stranger_weaver"])
def test_non_visible_callers_get_404_everywhere(who, amisha_client, make_member, jordan_client):
    client = amisha_client if who == "amisha" else make_member("weaver")[1]
    base = f"/api/members/{DIANE_ID}"
    assert client.get(f"{base}/overview").status_code == 404
    assert client.get(f"{base}/notes").status_code == 404
    assert client.post(f"{base}/notes", json={"body": "hi"}).status_code == 404
    assert client.post(f"{base}/brief").status_code == 404
    assert client.get(f"{base}/briefs").status_code == 404


# 5
def test_brief_is_stored_as_labeled_suggestion_not_a_note(jordan_client, confirmed, fake_model, database_url):
    obs, _ = confirmed
    fake_model._queue.append(points_for(obs["id"]))
    notes_before = note_count(database_url)
    r = jordan_client.post(f"/api/members/{DIANE_ID}/brief")
    assert r.status_code == 201
    body = r.json()
    assert body["available"] is True
    s = body["suggestion"]
    assert s["kind"] == "weaver_brief"
    assert s["label"] == "AI suggestion"
    assert s["summary"] == "Ferritin is on record."
    assert s["points"] == [{"text": "Ferritin 42 ng/mL.", "observation_ids": [obs["id"]]}]
    assert s["cited_observation_ids"] == [obs["id"]]
    assert s["model_id"] == "claude-opus-5-5"
    assert s["prompt_version"] == "weaver-brief-v1"
    assert s["created_at"] and s["id"]
    assert note_count(database_url) == notes_before
    assert stored_suggestions(database_url) == 1
    briefs = jordan_client.get(f"/api/members/{DIANE_ID}/briefs").json()["briefs"]
    assert [b["id"] for b in briefs] == [s["id"]]
    assert jordan_client.get(f"/api/members/{DIANE_ID}/notes").json()["notes"] == []


def test_member_reads_briefs_but_cannot_request_one(diane_client, jordan_client, confirmed, fake_model):
    obs, _ = confirmed
    fake_model._queue.append(points_for(obs["id"]))
    jordan_client.post(f"/api/members/{DIANE_ID}/brief")
    assert len(diane_client.get(f"/api/members/{DIANE_ID}/briefs").json()["briefs"]) == 1
    assert diane_client.post(f"/api/members/{DIANE_ID}/brief").status_code == 403  # 9


# 6
def test_unknown_citation_is_regenerated_once_then_fails_unstored(jordan_client, confirmed, fake_model, database_url):
    bogus = "00000000-0000-4000-8000-0000000000aa"
    fake_model._queue.extend([points_for(bogus), points_for("not-a-uuid")])
    r = jordan_client.post(f"/api/members/{DIANE_ID}/brief")
    assert r.status_code == 502
    assert r.json() == {"detail": CITATION_FAILURE}
    assert len(fake_model.requests) == 2
    assert stored_suggestions(database_url) == 0


def test_citing_another_members_observation_or_a_pending_candidate_is_regenerated(
    jordan_client, confirmed, foreign_observation, fake_model, database_url
):
    obs, pending = confirmed
    fake_model._queue.extend([points_for(foreign_observation, pending["id"]), points_for(obs["id"])])
    r = jordan_client.post(f"/api/members/{DIANE_ID}/brief")
    assert r.status_code == 201
    assert len(fake_model.requests) == 2
    assert r.json()["suggestion"]["cited_observation_ids"] == [obs["id"]]


@pytest.mark.parametrize("which", ["another_member", "pending_candidate"])
def test_only_foreign_or_unconfirmed_citations_fail_unstored(
    jordan_client, confirmed, foreign_observation, fake_model, database_url, which
):
    _, pending = confirmed
    bad = foreign_observation if which == "another_member" else pending["id"]
    fake_model._queue.extend([points_for(bad), points_for(bad)])
    r = jordan_client.post(f"/api/members/{DIANE_ID}/brief")
    assert r.status_code == 502
    assert r.json() == {"detail": CITATION_FAILURE}
    assert len(fake_model.requests) == 2
    assert stored_suggestions(database_url) == 0


@pytest.mark.parametrize("draft", [
    {"summary": "Nothing cited.", "points": []},
    {"summary": "Uncited point.", "points": [{"text": "A claim with no source.", "observation_ids": []}]},
])
def test_uncited_points_count_as_a_citation_failure(jordan_client, confirmed, fake_model, database_url, draft):
    fake_model._queue.extend([draft, draft])
    assert jordan_client.post(f"/api/members/{DIANE_ID}/brief").status_code == 502
    assert stored_suggestions(database_url) == 0


def test_stored_points_use_the_normalised_ids(jordan_client, confirmed, fake_model):
    obs, _ = confirmed
    fake_model._queue.append(points_for(obs["id"].replace("-", "").upper()))
    s = jordan_client.post(f"/api/members/{DIANE_ID}/brief").json()["suggestion"]
    assert s["points"][0]["observation_ids"] == [obs["id"]]
    assert s["cited_observation_ids"] == [obs["id"]]


def test_second_attempt_with_valid_citations_is_stored(jordan_client, confirmed, fake_model, database_url):
    obs, _ = confirmed
    fake_model._queue.extend([points_for("00000000-0000-4000-8000-0000000000aa"), points_for(obs["id"])])
    assert jordan_client.post(f"/api/members/{DIANE_ID}/brief").status_code == 201
    assert len(fake_model.requests) == 2
    assert stored_suggestions(database_url) == 1


def test_model_failure_is_502_and_unstored(jordan_client, confirmed, fake_model, database_url):
    fake_model._queue.append(ModelBadResponse("model returned no text"))
    r = jordan_client.post(f"/api/members/{DIANE_ID}/brief")
    assert r.status_code == 502
    assert "detail" in r.json()
    assert stored_suggestions(database_url) == 0


# 7
def test_brief_request_sends_only_confirmed_observations(jordan_client, confirmed, fake_model, database_url):
    obs, pending = confirmed
    fake_model._queue.append(points_for(obs["id"]))
    with psycopg.connect(database_url) as conn:
        storage_key = conn.execute("select storage_key from documents").fetchone()[0]
    jordan_client.post(f"/api/members/{DIANE_ID}/notes", json={"body": "SECRET-NOTE-TEXT"})
    assert jordan_client.post(f"/api/members/{DIANE_ID}/brief").status_code == 201
    (request,) = fake_model.requests
    sent = json.dumps(request, default=str)
    assert obs["id"] in sent
    assert "ferritin" in sent
    assert pending["id"] not in sent
    assert pending["source_text"] not in sent
    assert "hdl" not in sent.lower()
    assert "private_name_panel" not in sent
    assert "lab_panel_1" not in sent
    assert storage_key not in sent
    assert "Diane" not in sent
    assert "SECRET-NOTE-TEXT" not in sent
    assert obs["document_id"] not in sent


# 8
def test_no_credential_says_unavailable_and_stores_nothing(jordan_client, confirmed, database_url):
    app.dependency_overrides[get_model] = lambda: NoCredentialClient()
    r = jordan_client.post(f"/api/members/{DIANE_ID}/brief")
    assert r.status_code == 200
    assert r.json() == {"available": False, "reason": BRIEF_UNAVAILABLE}
    assert stored_suggestions(database_url) == 0


def test_no_confirmed_observations_skips_the_model(jordan_client, fake_model, database_url):
    r = jordan_client.post(f"/api/members/{DIANE_ID}/brief")
    assert r.status_code == 200
    assert r.json() == {"available": False, "reason": "No confirmed observations yet."}
    assert fake_model.requests == []
    assert stored_suggestions(database_url) == 0
