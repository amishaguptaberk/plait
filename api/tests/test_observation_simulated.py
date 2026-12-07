"""A confirmed observation keeps the simulated label of the candidate it came from."""

import psycopg
import pytest

from plait.model_client import NoCredentialClient
from plait.seed import DIANE_ID
from plait.worker import process_pending_jobs
from tests.test_documents_upload import upload

pytestmark = pytest.mark.usefixtures("clean_documents")


@pytest.fixture(autouse=True)
def clean_observations(database_url):
    yield
    with psycopg.connect(database_url) as conn:
        conn.execute("delete from observations")


def extract(client, store, database_url, name, ctype):
    r = upload(client, name=name, source=name, ctype=ctype)
    assert r.status_code == 201
    doc_id = r.json()["id"]
    assert process_pending_jobs(database_url, store=store, model_client=NoCredentialClient()) == 1
    cands = client.get(f"/api/documents/{doc_id}/candidates").json()["candidates"]
    return {c["metric_id"]: c for c in cands}


def accept(client, cand, edits=None):
    kwargs = {} if edits is None else {"json": {"edits": edits}}
    r = client.post(f"/api/candidates/{cand['id']}/accept", **kwargs)
    assert r.status_code == 201
    return r.json()


def assert_everywhere(client, metric_id, expected):
    obs = client.get(f"/api/members/{DIANE_ID}/observations").json()["observations"]
    assert [o["simulated"] for o in obs if o["metric_id"] == metric_id] == [expected]
    ms = client.get(f"/api/members/{DIANE_ID}/measurements").json()["measurements"]
    assert [m["simulated"] for m in ms if m["metric_id"] == metric_id] == [expected]
    series = client.get(f"/api/members/{DIANE_ID}/metrics/{metric_id}/history").json()["series"]
    assert [p["simulated"] for s in series for p in s["points"]] == [expected]


def test_accepted_simulated_candidate_stays_simulated_everywhere(diane_client, store, database_url):
    cands = extract(diane_client, store, database_url, "dexa_report.png", "image/png")
    assert cands["body_fat_percent"]["simulated"] is True
    body = accept(diane_client, cands["body_fat_percent"])
    assert body["simulated"] is True
    assert_everywhere(diane_client, "body_fat_percent", True)


def test_edited_accept_of_simulated_candidate_stays_simulated(diane_client, store, database_url):
    cands = extract(diane_client, store, database_url, "dexa_report.png", "image/png")
    body = accept(diane_client, cands["lean_mass"], {"value": "99.1"})
    assert body["edited"] is True and body["simulated"] is True
    assert_everywhere(diane_client, "lean_mass", True)


def test_accepted_pdf_text_candidate_is_not_simulated(diane_client, store, database_url):
    cands = extract(diane_client, store, database_url, "lab_panel_1.pdf", "application/pdf")
    assert cands["ferritin"]["simulated"] is False
    body = accept(diane_client, cands["ferritin"])
    assert body["simulated"] is False
    assert_everywhere(diane_client, "ferritin", False)


def test_migration_backfills_simulated_from_the_source_candidate(scratch_database_url, tmp_path):
    import shutil

    from plait.migrate import MIGRATIONS_DIR, migrate
    from plait.seed import DIANE_ID as member

    before = tmp_path / "before"
    before.mkdir()
    for path in sorted(MIGRATIONS_DIR.glob("*.sql")):
        if path.name < "20261206030000":
            shutil.copy(path, before / path.name)
    migrate(scratch_database_url, before)

    with psycopg.connect(scratch_database_url) as conn:
        conn.execute(
            "insert into members (id, display_name, role, is_demo) values (%s, 'Diane', 'member', true)",
            (member,),
        )
        doc = conn.execute(
            "insert into documents (owner_id, original_filename, media_type, size_bytes, sha256, "
            "storage_key, state) values (%s, 'd.png', 'image/png', 1, 'x', 'k', 'added') returning id",
            (member,),
        ).fetchone()[0]
        ids = {}
        for pos, simulated in enumerate((True, False)):
            cand = conn.execute(
                "insert into measurement_candidates (document_id, page, line_position, metric_id, "
                "document_label, source_text, extraction_method, review_status, simulated) "
                "values (%s, 1, %s, 'lean_mass', 'Lean mass', 'Lean mass 98.6 lb', 'fixture', 'accepted', %s) "
                "returning id",
                (doc, pos, simulated),
            ).fetchone()[0]
            ids[simulated] = conn.execute(
                "insert into observations (member_id, candidate_id, metric_id, aggregation, document_label, "
                "document_id, page, source_text, extraction_method, confirmed_by) "
                "values (%s, %s, 'lean_mass', 'scan_result', 'Lean mass', %s, 1, 'x', 'fixture', %s) returning id",
                (member, cand, doc, member),
            ).fetchone()[0]

    pending = sorted(p.name for p in MIGRATIONS_DIR.glob("*.sql") if p.name >= "20261206030000")
    assert migrate(scratch_database_url) == pending
    assert pending[0] == "20261206030000_observation_simulated.sql"
    with psycopg.connect(scratch_database_url) as conn:
        got = {i: conn.execute("select simulated from observations where id = %s", (i,)).fetchone()[0]
               for i in ids.values()}
    assert got == {ids[True]: True, ids[False]: False}
