import psycopg
import pytest

from plait.seed import DIANE_ID
from plait.worker import process_pending_jobs
from tests.test_documents_upload import upload

pytestmark = pytest.mark.usefixtures("clean_documents")

NO_STORE = "private, no-store"


@pytest.fixture(autouse=True)
def clean_observations(database_url):
    yield
    with psycopg.connect(database_url) as conn:
        conn.execute("delete from observations")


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
def panel2(diane_client, store, database_url):
    return extract(diane_client, store, database_url, "lab_panel_2.pdf")


def accept(client, cand, edits=None):
    kwargs = {} if edits is None else {"json": {"edits": edits}}
    r = client.post(f"/api/candidates/{cand['id']}/accept", **kwargs)
    assert r.status_code == 201, r.text
    return r.json()


def exclude(client, cand):
    assert client.post(f"/api/candidates/{cand['id']}/exclude").status_code == 200


def measurements(client, member_id=DIANE_ID):
    r = client.get(f"/api/members/{member_id}/measurements")
    assert r.status_code == 200
    return {m["metric_id"]: m for m in r.json()["measurements"]}


def history(client, metric, member_id=DIANE_ID):
    r = client.get(f"/api/members/{member_id}/metrics/{metric}/history")
    assert r.status_code == 200
    return r.json()


def test_measurements_shows_accepted_ferritin_with_source(diane_client, panel1):
    doc_id, c = panel1
    obs = accept(diane_client, c["ferritin"])
    m = measurements(diane_client)["ferritin"]
    assert m["value"] == 42
    assert m["unit"] == "ng/mL"
    assert m["measurement_date"] == "2026-09-15"
    assert m["interval_start"] is None and m["interval_end"] is None
    assert m["aggregation"] == "single_value"
    assert m["source_type"] == "uploaded_document"
    assert m["document_id"] == doc_id
    assert m["page"] == c["ferritin"]["page"]
    assert m["source_link"] == f"/api/documents/{doc_id}/pages/{m['page']}/preview"
    assert m["extraction_method"] == "pdf_text"
    assert m["edited"] is False
    assert m["observation_id"] == obs["id"]


def test_metric_without_confirmed_observation_is_absent(diane_client, panel1):
    _, c = panel1
    assert measurements(diane_client) == {}
    accept(diane_client, c["hdl"])
    got = measurements(diane_client)
    assert "ferritin" not in got
    assert history(diane_client, "ferritin") == {"metric_id": "ferritin", "series": []}
    assert history(diane_client, "not_a_metric")["series"] == []


def test_pending_candidate_does_not_change_latest_until_accepted(diane_client, panel1, panel2):
    _, c1 = panel1
    _, c2 = panel2
    accept(diane_client, c1["ferritin"])
    assert c2["ferritin"]["measurement_date"] == "2026-11-17"
    assert measurements(diane_client)["ferritin"]["measurement_date"] == "2026-09-15"
    assert len(history(diane_client, "ferritin")["series"][0]["points"]) == 1
    accept(diane_client, c2["ferritin"])
    assert measurements(diane_client)["ferritin"]["measurement_date"] == "2026-11-17"


def test_excluded_later_candidate_changes_nothing(diane_client, panel1, panel2):
    _, c1 = panel1
    _, c2 = panel2
    accept(diane_client, c1["ferritin"])
    exclude(diane_client, c2["ferritin"])
    assert measurements(diane_client)["ferritin"]["measurement_date"] == "2026-09-15"
    pts = history(diane_client, "ferritin")["series"][0]["points"]
    assert [p["measurement_date"] for p in pts] == ["2026-09-15"]


def test_single_point_is_not_a_trend_and_two_dates_are(diane_client, panel1, panel2):
    _, c1 = panel1
    _, c2 = panel2
    accept(diane_client, c1["ferritin"])
    h = history(diane_client, "ferritin")
    assert len(h["series"]) == 1
    assert h["series"][0]["is_trend"] is False
    accept(diane_client, c2["ferritin"])
    h = history(diane_client, "ferritin")
    assert h["metric_id"] == "ferritin"
    assert len(h["series"]) == 1
    s = h["series"][0]
    assert s["unit"] == "ng/mL" and s["aggregation"] == "single_value"
    assert s["is_trend"] is True
    assert [p["measurement_date"] for p in s["points"]] == ["2026-09-15", "2026-11-17"]
    assert all(p["source_link"].startswith("/api/documents/") for p in s["points"])


def test_two_points_on_the_same_date_are_not_a_trend(diane_client, panel1, panel2):
    _, c1 = panel1
    _, c2 = panel2
    accept(diane_client, c1["ferritin"])
    accept(diane_client, c2["ferritin"], {"measurement_date": "2026-09-15"})
    s = history(diane_client, "ferritin")["series"][0]
    assert len(s["points"]) == 2
    assert s["is_trend"] is False


def test_different_units_are_separate_series_and_not_converted(diane_client, panel1, panel2):
    _, c1 = panel1
    _, c2 = panel2
    a = accept(diane_client, c1["wbc"])
    b = accept(diane_client, c2["wbc"], {"unit": "K/uL"} if a["unit"] != "K/uL" else {"unit": "10^3/uL"})
    assert {a["unit"], b["unit"]} == {"10^3/uL", "K/uL"}
    series = history(diane_client, "wbc")["series"]
    assert len(series) == 2
    assert all(len(s["points"]) == 1 and s["is_trend"] is False for s in series)
    by_unit = {s["unit"]: s["points"][0]["value"] for s in series}
    assert by_unit[a["unit"]] == a["value"]
    assert by_unit[b["unit"]] == b["value"]
    assert measurements(diane_client)["wbc"]["edited"] is True


def test_same_unit_different_aggregation_are_separate_series(diane_client, panel1, panel2, database_url):
    _, c1 = panel1
    _, c2 = panel2
    accept(diane_client, c1["ferritin"])
    second = accept(diane_client, c2["ferritin"])
    with psycopg.connect(database_url) as conn:
        conn.execute(
            "update observations set measurement_date = null, interval_start = '2026-10-01', "
            "interval_end = '2026-10-31', aggregation = 'average' where id = %s",
            (second["id"],),
        )
    series = history(diane_client, "ferritin")["series"]
    assert {(s["unit"], s["aggregation"]) for s in series} == {("ng/mL", "single_value"), ("ng/mL", "average")}
    assert all(len(s["points"]) == 1 and s["is_trend"] is False for s in series)


def test_null_value_stays_null_never_zero(diane_client, panel1, database_url):
    _, c = panel1
    obs = accept(diane_client, c["ferritin"])
    with psycopg.connect(database_url) as conn:
        conn.execute("update observations set value = null where id = %s", (obs["id"],))
    assert measurements(diane_client)["ferritin"]["value"] is None
    assert history(diane_client, "ferritin")["series"][0]["points"][0]["value"] is None


def test_interval_observation_is_shown_with_its_interval(diane_client, panel1, database_url):
    _, c = panel1
    obs = accept(diane_client, c["ferritin"])
    with psycopg.connect(database_url) as conn:
        conn.execute(
            "update observations set measurement_date = null, interval_start = '2026-08-01', "
            "interval_end = '2026-08-31', aggregation = 'average' where id = %s",
            (obs["id"],),
        )
    m = measurements(diane_client)["ferritin"]
    assert m["measurement_date"] is None
    assert (m["interval_start"], m["interval_end"]) == ("2026-08-01", "2026-08-31")
    assert m["aggregation"] == "average"
    s = history(diane_client, "ferritin")["series"][0]
    assert s["points"][0]["interval_end"] == "2026-08-31"
    assert s["is_trend"] is False


def test_undated_observation_never_beats_a_dated_one(diane_client, panel1, panel2, database_url):
    _, c1 = panel1
    _, c2 = panel2
    accept(diane_client, c1["ferritin"])
    undated = accept(diane_client, c2["ferritin"])
    with psycopg.connect(database_url) as conn:
        conn.execute("update observations set measurement_date = null where id = %s", (undated["id"],))
    assert measurements(diane_client)["ferritin"]["measurement_date"] == "2026-09-15"
    pts = history(diane_client, "ferritin")["series"][0]["points"]
    assert [p["measurement_date"] for p in pts] == [None, "2026-09-15"]
    assert history(diane_client, "ferritin")["series"][0]["is_trend"] is False


def test_source_link_returns_private_png_of_the_page(diane_client, panel1):
    _, c = panel1
    accept(diane_client, c["ferritin"])
    link = measurements(diane_client)["ferritin"]["source_link"]
    r = diane_client.get(link)
    assert r.status_code == 200
    assert r.headers["content-type"] == "image/png"
    assert r.headers["cache-control"] == NO_STORE
    assert r.headers["x-plait-demo-data"] == "synthetic"
    assert r.content.startswith(b"\x89PNG\r\n\x1a\n")


def test_owner_sees_any_page_but_not_out_of_range(diane_client, panel1):
    doc_id, _ = panel1
    assert diane_client.get(f"/api/documents/{doc_id}/pages/1/preview").status_code == 200
    assert diane_client.get(f"/api/documents/{doc_id}/pages/99/preview").status_code == 404
    assert diane_client.get(f"/api/documents/{doc_id}/pages/0/preview").status_code == 404


def test_weaver_sees_only_pages_backing_an_observation(diane_client, jordan_client, panel1, database_url):
    doc_id, c = panel1
    with psycopg.connect(database_url) as conn:
        conn.execute("update documents set page_count = 2 where id = %s", (doc_id,))
        conn.execute("update measurement_candidates set page = 1 where id = %s", (c["ferritin"]["id"],))
    accept(diane_client, c["ferritin"])
    assert jordan_client.get(f"/api/documents/{doc_id}/pages/1/preview").status_code == 200
    assert jordan_client.get(f"/api/documents/{doc_id}/pages/2/preview").status_code == 404


def test_weaver_cannot_preview_before_any_confirmation(jordan_client, panel1):
    doc_id, _ = panel1
    assert jordan_client.get(f"/api/documents/{doc_id}/pages/1/preview").status_code == 404


def test_unrelated_callers_get_404(amisha_client, make_member, panel1, diane_client):
    doc_id, c = panel1
    accept(diane_client, c["ferritin"])
    _, stranger = make_member("weaver")
    for client in (amisha_client, stranger):
        assert client.get(f"/api/documents/{doc_id}/pages/1/preview").status_code == 404
        assert client.get(f"/api/members/{DIANE_ID}/measurements").status_code == 404
        assert client.get(f"/api/members/{DIANE_ID}/metrics/ferritin/history").status_code == 404


def test_assigned_weaver_reads_measurements(diane_client, jordan_client, panel1):
    _, c = panel1
    accept(diane_client, c["ferritin"])
    assert "ferritin" in measurements(jordan_client)
    assert history(jordan_client, "ferritin")["series"]


def test_anonymous_is_rejected(anon_client):
    assert anon_client.get(f"/api/members/{DIANE_ID}/measurements").status_code == 401


def test_image_document_previews_as_itself(diane_client, database_url, store):
    png = b"\x89PNG\r\n\x1a\n" + b"x" * 20
    r = upload(diane_client, data=png, name="scan.png", ctype="image/png")
    doc_id = r.json()["id"]
    got = diane_client.get(f"/api/documents/{doc_id}/pages/1/preview")
    assert got.status_code == 200
    assert got.headers["content-type"] == "image/png"
    assert got.headers["cache-control"] == NO_STORE
    assert got.headers["x-plait-demo-data"] == "synthetic"
    assert got.content == png
    assert diane_client.get(f"/api/documents/{doc_id}/pages/2/preview").status_code == 404


def test_storage_key_scanner_fails_a_response_that_leaks_a_key(panel1, database_url):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    doc_id, _ = panel1
    with psycopg.connect(database_url) as conn:
        key = conn.execute("select storage_key from documents where id = %s", (doc_id,)).fetchone()[0]
    leaky = FastAPI()
    leaky.get("/leak")(lambda: {"k": key})
    with pytest.raises(AssertionError, match="storage key"):
        TestClient(leaky).get("/leak")


def test_storage_key_scanner_covers_streamed_responses_and_headers(panel1, database_url):
    from fastapi import FastAPI, Response
    from fastapi.testclient import TestClient

    doc_id, _ = panel1
    with psycopg.connect(database_url) as conn:
        key = conn.execute("select storage_key from documents where id = %s", (doc_id,)).fetchone()[0]
    leaky = FastAPI()
    leaky.get("/body")(lambda: {"k": key})
    leaky.get("/header")(lambda: Response("ok", headers={"X-Leak": key}))
    client = TestClient(leaky)
    with pytest.raises(AssertionError, match="storage key"):
        with client.stream("GET", "/body"):
            pass
    with pytest.raises(AssertionError, match="storage key"):
        client.get("/header")
