import psycopg
import pytest

from plait.demo_data import NOTE_BODY, load_demo_data
from plait.seed import DIANE_ID, JORDAN_ID

pytestmark = pytest.mark.usefixtures("clean_documents")


def counts(url):
    with psycopg.connect(url) as conn:
        obs = conn.execute("select count(*) from observations where member_id = %s", (DIANE_ID,)).fetchone()[0]
        pending = conn.execute(
            "select count(*) from measurement_candidates where review_status = 'pending'"
        ).fetchone()[0]
        notes = conn.execute(
            "select count(*) from review_notes where author_id = %s and member_id = %s and body = %s",
            (JORDAN_ID, DIANE_ID, NOTE_BODY),
        ).fetchone()[0]
        docs = conn.execute("select count(*) from documents where owner_id = %s", (DIANE_ID,)).fetchone()[0]
    return obs, pending, notes, docs


@pytest.fixture(autouse=True)
def wipe(database_url):
    def go():
        with psycopg.connect(database_url) as conn:
            conn.execute("delete from review_notes")
            conn.execute("delete from observations")

    go()
    yield
    go()


def test_demo_data_gives_diane_confirmed_observations_and_a_note_once(database_url, store, jordan_client):
    load_demo_data(database_url, store)
    obs, pending, notes, docs = counts(database_url)
    assert obs == 27
    assert pending == 0
    with psycopg.connect(database_url) as conn:
        split = dict(conn.execute(
            "select simulated, count(*) from observations where member_id = %s group by simulated", (DIANE_ID,)
        ).fetchall())
    assert split == {False: 24, True: 3}  # lab panels read from PDF text; DEXA image from the fixture adapter
    assert notes == 1
    assert docs == 3
    first = counts(database_url)

    load_demo_data(database_url, store)
    assert counts(database_url) == first

    overview = jordan_client.get(f"/api/members/{DIANE_ID}/overview").json()
    assert len(overview["observations"]) == obs
    assert all(o["source_link"] for o in overview["observations"])


def test_demo_data_leaves_candidates_with_blocking_flags_pending(database_url, store):
    load_demo_data(database_url, store)
    with psycopg.connect(database_url) as conn:
        doc = conn.execute(
            "select id from documents where owner_id = %s order by uploaded_at limit 1", (DIANE_ID,)
        ).fetchone()[0]
        conn.execute("update documents set state = 'ready_for_review' where id = %s", (doc,))
        flagged = conn.execute(
            "insert into measurement_candidates (document_id, page, line_position, metric_id, document_label, "
            "source_text, extraction_method, flags) values (%s, 1, 999, 'ferritin', 'Ferritin', 'Ferritin 61', "
            "'pdf_text', '{missing_unit}') returning id",
            (doc,),
        ).fetchone()[0]

    load_demo_data(database_url, store)
    with psycopg.connect(database_url) as conn:
        status = conn.execute("select review_status from measurement_candidates where id = %s", (flagged,)).fetchone()[0]
        observed = conn.execute("select count(*) from observations where candidate_id = %s", (flagged,)).fetchone()[0]
        state = conn.execute("select state from documents where id = %s", (doc,)).fetchone()[0]
    assert (status, observed, state) == ("pending", 0, "ready_for_review")


def test_demo_data_refuses_to_run_in_production(monkeypatch, database_url):
    from plait.demo_data import main

    monkeypatch.setenv("PLAIT_ENV", "production")
    with psycopg.connect(database_url) as conn:
        before = conn.execute("select count(*) from observations").fetchone()[0]
    with pytest.raises(SystemExit, match="development only"):
        main()
    with psycopg.connect(database_url) as conn:
        assert conn.execute("select count(*) from observations").fetchone()[0] == before
