import threading
from datetime import datetime, timedelta, timezone

import psycopg
import pytest

from plait.review import CONFIRMATION_LABEL
from plait.seed import DIANE_ID
from plait.worker import process_pending_jobs
from tests.conftest import _client
from tests.test_documents_upload import upload

pytestmark = pytest.mark.usefixtures("clean_documents")


def extract(client, store, database_url, name):
    r = upload(client, name=name, source=name)
    assert r.status_code == 201
    doc_id = r.json()["id"]
    assert process_pending_jobs(database_url, store=store) == 1
    cands = client.get(f"/api/documents/{doc_id}/candidates").json()["candidates"]
    return doc_id, {c["metric_id"]: c for c in cands}


@pytest.fixture
def panel1(diane_client, store, database_url):
    return extract(diane_client, store, database_url, "lab_panel_1.pdf")


@pytest.fixture
def edge(diane_client, store, database_url):
    return extract(diane_client, store, database_url, "lab_panel_edge.pdf")


def accept(client, cand, edits=None):
    kwargs = {} if edits is None else {"json": {"edits": edits}}
    return client.post(f"/api/candidates/{cand['id']}/accept", **kwargs)


def observations(client, member_id=DIANE_ID):
    r = client.get(f"/api/members/{member_id}/observations")
    assert r.status_code == 200
    return r.json()["observations"]


def count_observations(database_url):
    with psycopg.connect(database_url) as conn:
        return conn.execute("select count(*) from observations").fetchone()[0]


@pytest.fixture(autouse=True)
def clean_observations(database_url):
    yield
    with psycopg.connect(database_url) as conn:
        conn.execute("delete from observations")


def test_accept_creates_observation_with_full_source(diane_client, panel1):
    _, c = panel1
    ferritin = c["ferritin"]
    r = accept(diane_client, ferritin)
    assert r.status_code == 201
    o = r.json()
    assert o["member_id"] == str(DIANE_ID)
    assert o["candidate_id"] == ferritin["id"]
    assert o["metric_id"] == "ferritin"
    assert o["value"] == 42
    assert o["comparator"] is None
    assert o["unit"] == "ng/mL"
    assert o["measurement_date"] == "2026-09-15"
    assert o["aggregation"] == "single_value"
    assert o["document_label"] == ferritin["document_label"]
    assert o["document_id"] == ferritin["document_id"]
    assert o["page"] == ferritin["page"]
    assert o["source_text"] == ferritin["source_text"]
    assert o["extraction_method"] == "pdf_text"
    assert o["model_id"] is None
    assert o["edited"] is False
    assert o["confirmed_by"] == str(DIANE_ID)
    assert o["confirmed_at"]
    assert r.headers["X-Plait-Demo-Data"] == "synthetic"
    after = diane_client.get(f"/api/documents/{ferritin['document_id']}/candidates").json()["candidates"]
    assert {x["metric_id"]: x["review_status"] for x in after}["ferritin"] == "accepted"


def test_observation_copies_every_source_field_from_the_candidate(diane_client, panel1, database_url):
    _, c = panel1
    cand = c["hdl"]
    with psycopg.connect(database_url) as conn:
        conn.execute(
            "update measurement_candidates set extraction_method = 'vision_llm', model_id = 'test-model-1', "
            "page = 2, line_position = 40, comparator = '<', value = 61.5, aggregation = 'average', "
            "document_label = 'HDL Chol', source_text = 'HDL Chol < 61.5 mg/dL' where id = %s",
            (cand["id"],),
        )
    before = datetime.now(timezone.utc)
    r = accept(diane_client, cand)
    after = datetime.now(timezone.utc)
    assert r.status_code == 201
    o = r.json()
    assert o["extraction_method"] == "vision_llm"
    assert o["model_id"] == "test-model-1"
    assert o["page"] == 2
    assert o["member_id"] == str(DIANE_ID)
    assert o["metric_id"] == "hdl"
    assert o["value"] == 61.5
    assert o["comparator"] == "<"
    assert o["unit"] == "mg/dL"
    assert o["measurement_date"] == "2026-09-15"
    assert o["aggregation"] == "average"
    assert o["document_label"] == "HDL Chol"
    assert o["document_id"] == cand["document_id"]
    assert o["source_text"] == "HDL Chol < 61.5 mg/dL"
    assert o["edited"] is False
    assert o["confirmed_by"] == str(DIANE_ID)
    confirmed = datetime.fromisoformat(o["confirmed_at"])
    assert confirmed.utcoffset() == timedelta(0)
    assert before <= confirmed <= after


def test_database_rejects_a_second_observation_for_the_same_candidate(diane_client, panel1, database_url):
    cand = panel1[1]["ferritin"]
    assert accept(diane_client, cand).status_code == 201
    with psycopg.connect(database_url) as conn, pytest.raises(psycopg.errors.UniqueViolation):
        conn.execute(
            "insert into observations (member_id, candidate_id, metric_id, aggregation, document_label, "
            "document_id, page, source_text, extraction_method, confirmed_by) "
            "select member_id, candidate_id, metric_id, aggregation, document_label, document_id, page, "
            "source_text, extraction_method, confirmed_by from observations where candidate_id = %s",
            (cand["id"],),
        )


def test_accept_response_carries_confirmation_label(diane_client, panel1):
    r = accept(diane_client, panel1[1]["ferritin"])
    assert r.json()["confirmation_label"] == CONFIRMATION_LABEL
    assert "not clinical validation" in CONFIRMATION_LABEL
    assert "matches your document" in CONFIRMATION_LABEL


def test_observations_list_has_only_accepted_and_edited_not_pending_or_excluded(diane_client, panel1):
    _, c = panel1
    assert accept(diane_client, c["ferritin"]).status_code == 201
    assert diane_client.post(f"/api/candidates/{c['tsh']['id']}/exclude").status_code == 200
    got = observations(diane_client)
    assert [o["metric_id"] for o in got] == ["ferritin"]


def test_observations_list_orders_newest_date_first_nulls_last(diane_client, edge, panel1, database_url):
    _, e = edge
    _, p = panel1
    assert accept(diane_client, e["wbc"], {"measurement_date": "2026-03-04"}).status_code == 201
    assert accept(diane_client, p["ferritin"]).status_code == 201  # 2026-09-15
    assert accept(diane_client, e["tsh"], {"measurement_date": "2026-01-02"}).status_code == 201
    with psycopg.connect(database_url) as conn:
        conn.execute("update observations set measurement_date = null where metric_id = 'tsh'")
    dates = [o["measurement_date"] for o in observations(diane_client)]
    assert dates == ["2026-09-15", "2026-03-04", None]


def test_accept_blocked_candidate_without_edit_is_422_naming_fields(diane_client, edge, database_url):
    _, e = edge
    r = accept(diane_client, e["ferritin"])
    assert r.status_code == 422
    assert r.json()["detail"] == {"needs_values": ["unit", "measurement_date"]}
    r = accept(diane_client, e["hematocrit"])
    assert r.json()["detail"] == {"needs_values": ["value", "measurement_date"]}
    assert count_observations(database_url) == 0


def test_edit_covering_only_part_of_the_blockers_is_still_422(diane_client, edge):
    _, e = edge
    r = accept(diane_client, e["ferritin"], {"unit": "ng/mL"})
    assert r.status_code == 422
    assert r.json()["detail"] == {"needs_values": ["measurement_date"]}


def test_edit_supplying_blockers_creates_edited_observation_and_keeps_original(diane_client, edge):
    doc_id, e = edge
    r = accept(diane_client, e["ferritin"], {"unit": "ng/mL", "measurement_date": "2026-03-04"})
    assert r.status_code == 201
    o = r.json()
    assert o["edited"] is True
    assert o["unit"] == "ng/mL"
    assert o["measurement_date"] == "2026-03-04"
    assert o["value"] == 42  # uncorrected fields fall back to the candidate's
    cand = {x["metric_id"]: x for x in diane_client.get(f"/api/documents/{doc_id}/candidates").json()["candidates"]}["ferritin"]
    assert cand["review_status"] == "edited"
    assert cand["unit"] is None
    assert cand["measurement_date"] is None
    assert cand["raw_date_text"] == "03/04/2026"


def test_edit_value_with_comparator_and_unreadable_value_fixed(diane_client, edge):
    _, e = edge
    r = accept(diane_client, e["hematocrit"], {"value": "<35.5", "measurement_date": "2026-03-04"})
    assert r.status_code == 201
    assert r.json()["value"] == 35.5
    assert r.json()["comparator"] == "<"


def test_edit_in_unit_not_allowed_for_metric_is_422(diane_client, edge, database_url):
    _, e = edge
    r = accept(diane_client, e["ferritin"], {"unit": "mg/dL", "measurement_date": "2026-03-04"})
    assert r.status_code == 422
    assert r.json()["detail"] == {"invalid": ["unit"]}
    assert count_observations(database_url) == 0


@pytest.mark.parametrize("edits", [{"value": "abc"}, {"measurement_date": "03/04/2026"}, {"measurement_date": "2026-02-30"}, {"unit": "  "}])
def test_edited_values_go_through_extraction_validation(diane_client, edge, edits):
    _, e = edge
    assert accept(diane_client, e["wbc"], edits).status_code == 422


def test_edit_with_none_of_value_unit_date_is_422(diane_client, panel1, database_url):
    c = panel1[1]["ferritin"]
    assert accept(diane_client, c, {}).status_code == 422
    assert count_observations(database_url) == 0


def test_unrecognized_unit_blocks_unless_edit_fixes_unit(diane_client, panel1, database_url):
    c = panel1[1]["ferritin"]
    with psycopg.connect(database_url) as conn:
        conn.execute(
            "update measurement_candidates set unit = 'furlongs', flags = '{unit_unrecognized}' where id = %s",
            (c["id"],),
        )
    r = accept(diane_client, c)
    assert r.status_code == 422
    assert r.json()["detail"] == {"needs_values": ["unit"]}
    assert accept(diane_client, c, {"unit": "ng/mL"}).status_code == 201


def test_exclude_creates_no_observation_and_is_final(diane_client, panel1, database_url):
    c = panel1[1]["ferritin"]
    r = diane_client.post(f"/api/candidates/{c['id']}/exclude")
    assert r.status_code == 200
    assert r.json()["review_status"] == "excluded"
    assert count_observations(database_url) == 0
    assert accept(diane_client, c).status_code == 409
    assert accept(diane_client, c, {"value": "50"}).status_code == 409
    assert diane_client.post(f"/api/candidates/{c['id']}/exclude").status_code == 409
    assert count_observations(database_url) == 0


def test_changing_accepted_or_edited_candidate_is_409(diane_client, panel1, edge):
    p = panel1[1]["ferritin"]
    assert accept(diane_client, p).status_code == 201
    assert accept(diane_client, p, {"value": "50"}).status_code == 409
    assert diane_client.post(f"/api/candidates/{p['id']}/exclude").status_code == 409
    e = edge[1]["wbc"]
    assert accept(diane_client, e, {"measurement_date": "2026-03-04"}).status_code == 201
    assert accept(diane_client, e).status_code == 409
    assert accept(diane_client, e, {"value": "5"}).status_code == 409
    assert diane_client.post(f"/api/candidates/{e['id']}/exclude").status_code == 409


def test_accepting_twice_returns_same_observation(diane_client, panel1, database_url):
    c = panel1[1]["ferritin"]
    first = accept(diane_client, c)
    second = accept(diane_client, c)
    assert first.status_code == 201
    assert second.status_code == 200
    assert second.json()["id"] == first.json()["id"]
    assert count_observations(database_url) == 1


def test_two_concurrent_accepts_produce_one_observation(panel1, database_url):
    c = panel1[1]["ferritin"]
    barrier = threading.Barrier(2)
    results = []

    def go():
        client = _client(DIANE_ID)
        barrier.wait()
        results.append(accept(client, c))

    threads = [threading.Thread(target=go) for _ in range(2)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert sorted(r.status_code for r in results) == [200, 201]
    assert len({r.json()["id"] for r in results}) == 1
    assert count_observations(database_url) == 1


def test_document_becomes_added_when_no_pending_candidates_remain(diane_client, panel1):
    doc_id, c = panel1
    items = list(c.values())
    for i, cand in enumerate(items[:-1]):
        r = accept(diane_client, cand) if i % 2 == 0 else diane_client.post(f"/api/candidates/{cand['id']}/exclude")
        assert r.status_code in (200, 201)
        assert diane_client.get(f"/api/documents/{doc_id}").json()["state"] == "ready_for_review"
    assert diane_client.post(f"/api/candidates/{items[-1]['id']}/exclude").status_code == 200
    assert diane_client.get(f"/api/documents/{doc_id}").json()["state"] == "added"


def test_candidate_of_unready_document_is_409(diane_client, panel1, database_url):
    doc_id, c = panel1
    with psycopg.connect(database_url) as conn:
        conn.execute("update documents set state = 'processing' where id = %s", (doc_id,))
    assert accept(diane_client, c["ferritin"]).status_code == 409
    assert count_observations(database_url) == 0


def test_assigned_weaver_cannot_review_but_can_read(jordan_client, panel1, diane_client):
    c = panel1[1]["ferritin"]
    assert accept(jordan_client, c).status_code == 403
    assert jordan_client.post(f"/api/candidates/{c['id']}/exclude").status_code == 403
    assert accept(diane_client, c).status_code == 201
    assert len(observations(jordan_client)) == 1


def test_other_member_and_unassigned_weaver_get_404(amisha_client, make_member, panel1, database_url):
    c = panel1[1]["ferritin"]
    assert accept(amisha_client, c).status_code == 404
    assert amisha_client.post(f"/api/candidates/{c['id']}/exclude").status_code == 404
    _, weaver = make_member("weaver")
    assert accept(weaver, c).status_code == 404
    assert weaver.get(f"/api/members/{DIANE_ID}/observations").status_code == 404
    assert amisha_client.get(f"/api/members/{DIANE_ID}/observations").status_code == 404
    assert count_observations(database_url) == 0


def test_unknown_candidate_is_404(diane_client):
    assert accept(diane_client, {"id": "00000000-0000-0000-0000-000000000000"}).status_code == 404
