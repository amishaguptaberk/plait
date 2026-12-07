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
    assert obs >= 12
    assert notes == 1
    assert docs == 3
    first = counts(database_url)

    load_demo_data(database_url, store)
    assert counts(database_url) == first

    overview = jordan_client.get(f"/api/members/{DIANE_ID}/overview").json()
    assert len(overview["observations"]) == obs
    assert all(o["source_link"] for o in overview["observations"])
