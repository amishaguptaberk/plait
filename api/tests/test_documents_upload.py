from pathlib import Path

import pytest

from plait.seed import DIANE_ID

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures" / "synthetic"
pytestmark = pytest.mark.usefixtures("clean_documents")


def upload(client, member_id=DIANE_ID, data=None, name="lab_panel_1.pdf", confirmed="true", ctype="application/pdf", source="lab_panel_1.pdf"):
    if data is None:
        data = (FIXTURES / source).read_bytes()
    form = {} if confirmed is None else {"synthetic_confirmed": confirmed}
    return client.post(
        f"/api/members/{member_id}/documents", files={"file": (name, data, ctype)}, data=form
    )


def test_upload_panel_1_with_confirmation_creates_uploaded_document(diane_client):
    r = upload(diane_client)
    assert r.status_code == 201
    body = r.json()
    assert body["state"] == "uploaded"
    assert body["owner_id"] == str(DIANE_ID)
    assert body["original_filename"] == "lab_panel_1.pdf"
    assert body["media_type"] == "application/pdf"
    assert body["size_bytes"] == len((FIXTURES / "lab_panel_1.pdf").read_bytes())
    assert len(body["sha256"]) == 64
    assert body["page_count"] == 2
    assert body["uploaded_at"]
    assert body["attempts"] == 0
    assert "storage_key" not in body
    assert r.headers["X-Plait-Demo-Data"] == "synthetic"


@pytest.mark.parametrize("confirmed", [None, "false", ""])
def test_upload_without_confirmation_is_422(diane_client, confirmed):
    assert upload(diane_client, confirmed=confirmed).status_code == 422


def test_upload_other_media_type_is_415_even_if_client_says_pdf(diane_client):
    r = upload(diane_client, data=b"just some text", name="notes.txt", ctype="application/pdf")
    assert r.status_code == 415


def test_upload_empty_file_is_422(diane_client):
    assert upload(diane_client, data=b"").status_code == 422


def test_upload_over_15_mb_is_413(diane_client):
    r = upload(diane_client, data=b"%PDF-" + b"0" * (15 * 1024 * 1024))
    assert r.status_code == 413


def test_upload_exactly_15_mb_is_accepted(diane_client):
    r = upload(diane_client, data=b"%PDF-" + b"0" * (15 * 1024 * 1024 - 5))
    assert r.status_code == 201


def test_upload_png_and_jpeg_are_accepted(diane_client):
    png = upload(diane_client, data=b"\x89PNG\r\n\x1a\n" + b"1", name="a.png", ctype="image/png")
    jpg = upload(diane_client, data=b"\xff\xd8\xff\xe0" + b"2", name="a.jpg", ctype="image/jpeg")
    assert png.status_code == 201 and png.json()["media_type"] == "image/png"
    assert jpg.status_code == 201 and jpg.json()["media_type"] == "image/jpeg"
    assert png.json()["page_count"] is None


def test_upload_access_matrix(anon_client, amisha_client, jordan_client, make_member):
    assert upload(anon_client).status_code == 401
    assert upload(amisha_client).status_code == 404  # another member's data
    assert upload(jordan_client).status_code == 403  # assigned Weaver: member-only action
    _, stranger = make_member("weaver")
    assert upload(stranger).status_code == 404  # unassigned Weaver


def test_reupload_of_identical_bytes_returns_existing_document_and_no_new_job(diane_client, database_url):
    import psycopg

    first = upload(diane_client)
    second = upload(diane_client, name="renamed.pdf")
    assert first.status_code == 201
    assert second.status_code == 200  # existing document, not created again
    assert second.json()["id"] == first.json()["id"]
    with psycopg.connect(database_url) as conn:
        assert conn.execute("select count(*) from extraction_jobs").fetchone()[0] == 1
        assert conn.execute("select count(*) from documents").fetchone()[0] == 1


def test_upload_stores_original_privately(diane_client, store, tmp_path):
    r = upload(diane_client)
    assert r.status_code == 201
    stored = [p for p in (tmp_path / "storage").iterdir() if p.suffix == ""]
    assert len(stored) == 1
    assert stored[0].read_bytes() == (FIXTURES / "lab_panel_1.pdf").read_bytes()
    assert stored[0].name not in r.text
