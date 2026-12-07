import json
import struct
import threading
import zlib
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

import psycopg
import pytest

from plait.extraction.types import ExtractionResult, TransientExtractorError
from plait.seed import AMISHA_ID, DIANE_ID
from plait.worker import process_pending_jobs
from tests.test_documents_upload import FIXTURES, upload

pytestmark = pytest.mark.usefixtures("clean_documents")



def soon() -> datetime:
    """A clock reading just after the job was queued (the database stamps it with real time)."""
    return datetime.now(timezone.utc) + timedelta(seconds=2)


def truth(name):
    return json.loads((FIXTURES / f"{name}.truth.json").read_text())["candidates"]


def tiny_png() -> bytes:
    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))

    ihdr = struct.pack(">IIBBBBB", 1, 1, 8, 0, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(b"\x00\x00")) + chunk(b"IEND", b"")


def run_upload_and_worker(client, store, database_url, name="lab_panel_1.pdf", **kw):
    r = upload(client, name=name, source=name, **kw)
    assert r.status_code == 201
    doc_id = r.json()["id"]
    assert process_pending_jobs(database_url, store=store) == 1
    return doc_id


def get_candidates(client, doc_id):
    r = client.get(f"/api/documents/{doc_id}/candidates")
    assert r.status_code == 200
    return r.json()["candidates"]


@pytest.mark.parametrize("name", ["lab_panel_1", "lab_panel_2", "lab_panel_edge"])
def test_worker_produces_candidates_matching_ground_truth(diane_client, store, database_url, name):
    doc_id = run_upload_and_worker(diane_client, store, database_url, name=f"{name}.pdf")
    doc = diane_client.get(f"/api/documents/{doc_id}").json()
    assert doc["state"] == "ready_for_review"
    assert doc["failure_reason"] is None
    got = get_candidates(diane_client, doc_id)
    expected = truth(name)
    assert len(got) == len(expected) == 12
    for g, e in zip(got, expected):
        for field in ("page", "line_position", "metric_id", "document_label", "comparator", "unit",
                      "measurement_date", "raw_date_text", "aggregation", "source_text",
                      "extraction_method", "model_id", "review_status"):
            assert g[field] == e[field], (e["metric_id"], field)
        assert sorted(g["flags"]) == e["flags"], e["metric_id"]
        if e["value"] is None:
            assert g["value"] is None
        else:
            assert Decimal(str(g["value"])) == Decimal(e["value"]), e["metric_id"]
        assert g["document_id"] == doc_id


def test_panel_dates_are_the_collection_dates_not_the_upload_date(diane_client, store, database_url):
    doc_id = run_upload_and_worker(diane_client, store, database_url, name="lab_panel_1.pdf")
    ferritin = next(c for c in get_candidates(diane_client, doc_id) if c["metric_id"] == "ferritin")
    assert ferritin["page"] == 1
    assert ferritin["source_text"] == "Ferritin 42 ng/mL (ref 15-150)"
    assert ferritin["extraction_method"] == "pdf_text"
    assert ferritin["model_id"] is None
    assert ferritin["measurement_date"] == "2026-09-15"
    uploaded = diane_client.get(f"/api/documents/{doc_id}").json()["uploaded_at"][:10]
    assert ferritin["measurement_date"] != uploaded
    doc2 = run_upload_and_worker(diane_client, store, database_url, name="lab_panel_2.pdf")
    dates = {c["measurement_date"] for c in get_candidates(diane_client, doc2)}
    assert dates == {"2026-11-17"}


def test_candidates_are_in_page_then_position_order(diane_client, store, database_url):
    doc_id = run_upload_and_worker(diane_client, store, database_url)
    got = [(c["page"], c["line_position"]) for c in get_candidates(diane_client, doc_id)]
    assert got == sorted(got) and {p for p, _ in got} == {1, 2}


def test_edge_panel_flags_and_nothing_is_filled_in(diane_client, store, database_url):
    doc_id = run_upload_and_worker(diane_client, store, database_url, name="lab_panel_edge.pdf")
    by_metric = {c["metric_id"]: c for c in get_candidates(diane_client, doc_id)}
    hct = by_metric["hematocrit"]
    assert hct["value"] is None and "unreadable_value" in hct["flags"]
    fer = by_metric["ferritin"]
    assert fer["unit"] is None and "missing_unit" in fer["flags"] and fer["value"] == 42
    tsh = by_metric["tsh"]
    assert tsh["comparator"] == "<" and tsh["value"] == 0.5
    for c in by_metric.values():
        assert c["measurement_date"] is None
        assert c["raw_date_text"] == "03/04/2026"
        assert "ambiguous_date" in c["flags"]


def test_non_lab_pdf_fails_unsupported_format(diane_client, store, database_url):
    doc_id = run_upload_and_worker(diane_client, store, database_url, name="not_a_lab.pdf")
    doc = diane_client.get(f"/api/documents/{doc_id}").json()
    assert doc["state"] == "failed"
    assert doc["failure_reason"] == "unsupported_format"
    assert doc["attempts"] == 1
    assert get_candidates(diane_client, doc_id) == []


def test_unknown_png_without_a_credential_fails_as_simulated_unknown_document(diane_client, store, database_url):
    # Images now go to the visual path (A4); with no credential only known fixtures are served.
    r = upload(diane_client, data=tiny_png(), name="scan.png", ctype="image/png")
    process_pending_jobs(database_url, store=store)
    doc = diane_client.get(f"/api/documents/{r.json()['id']}").json()
    assert doc["state"] == "failed" and doc["failure_reason"] == "simulated_extractor_unknown_document"


def test_corrupt_pdf_fails_unreadable_document(diane_client, store, database_url):
    r = upload(diane_client, data=b"%PDF-1.7 this is not really a pdf", name="broken.pdf")
    assert r.json()["page_count"] is None
    process_pending_jobs(database_url, store=store)
    doc = diane_client.get(f"/api/documents/{r.json()['id']}").json()
    assert doc["state"] == "failed" and doc["failure_reason"] == "unreadable_document"


class FlakyExtractor:
    def __init__(self, failures):
        self.failures = failures
        self.calls = 0

    def extract(self, data, media_type):
        self.calls += 1
        if self.calls <= self.failures:
            raise TransientExtractorError("upstream timeout")
        from plait.extraction.router import RoutingExtractor

        return RoutingExtractor().extract(data, media_type)


def test_transient_errors_retry_with_backoff_then_fail_then_manual_retry_succeeds(
    diane_client, store, database_url
):
    doc_id = upload(diane_client).json()["id"]
    flaky = FlakyExtractor(failures=3)
    T0 = soon()
    # Attempt 1; not due again until the backoff has passed.
    assert process_pending_jobs(database_url, store=store, extractors=flaky, now=T0) == 1
    assert process_pending_jobs(database_url, store=store, extractors=flaky, now=T0) == 0
    doc = diane_client.get(f"/api/documents/{doc_id}").json()
    assert doc["state"] == "uploaded" and doc["attempts"] == 1
    assert process_pending_jobs(database_url, store=store, extractors=flaky, now=T0 + timedelta(minutes=1)) == 1
    assert process_pending_jobs(database_url, store=store, extractors=flaky, now=T0 + timedelta(minutes=2)) == 1
    doc = diane_client.get(f"/api/documents/{doc_id}").json()
    assert (doc["state"], doc["failure_reason"], doc["attempts"]) == ("failed", "extractor_error", 3)
    assert flaky.calls == 3

    r = diane_client.post(f"/api/documents/{doc_id}/retry")
    assert r.status_code == 200 and r.json()["state"] == "uploaded" and r.json()["attempts"] == 0
    assert process_pending_jobs(database_url, store=store, extractors=flaky) == 1
    doc = diane_client.get(f"/api/documents/{doc_id}").json()
    assert doc["state"] == "ready_for_review"
    assert len(get_candidates(diane_client, doc_id)) == 12


def test_retry_of_a_document_that_is_not_failed_is_409(diane_client, store, database_url):
    doc_id = upload(diane_client).json()["id"]
    assert diane_client.post(f"/api/documents/{doc_id}/retry").status_code == 409  # uploaded
    process_pending_jobs(database_url, store=store)
    assert diane_client.post(f"/api/documents/{doc_id}/retry").status_code == 409  # ready_for_review


def test_two_workers_process_each_job_exactly_once(diane_client, store, database_url):
    for name in ("lab_panel_1.pdf", "lab_panel_2.pdf", "lab_panel_edge.pdf", "not_a_lab.pdf"):
        assert upload(diane_client, name=name, source=name).status_code == 201

    barrier = threading.Barrier(2, timeout=10)
    seen: list[bytes] = []
    lock = threading.Lock()

    class Slow:
        def extract(self, data, media_type):
            with lock:
                seen.append(data)
            try:
                barrier.wait()  # both workers are inside an extraction at the same time
            except threading.BrokenBarrierError:
                pass
            from plait.extraction.router import RoutingExtractor

            return RoutingExtractor().extract(data, media_type)

    counts = []
    threads = [
        threading.Thread(
            target=lambda: counts.append(process_pending_jobs(database_url, store=store, extractors=Slow()))
        )
        for _ in range(2)
    ]
    [t.start() for t in threads]
    [t.join(30) for t in threads]
    assert sum(counts) == 4
    assert len(seen) == 4 and len(set(seen)) == 4  # no document extracted twice
    with psycopg.connect(database_url) as conn:
        assert conn.execute("select count(*) from measurement_candidates").fetchone()[0] == 36
        assert conn.execute("select count(*) from extraction_jobs where status in ('done','failed')").fetchone()[0] == 4


def test_rerun_after_crash_between_candidate_write_and_state_update_does_not_duplicate(
    diane_client, store, database_url
):
    doc_id = upload(diane_client).json()["id"]
    T0 = soon()

    class Crash(Exception):
        pass

    def crash():
        raise Crash

    with pytest.raises(Crash):
        process_pending_jobs(database_url, store=store, now=T0, after_write=crash)
    with psycopg.connect(database_url) as conn:
        assert conn.execute("select count(*) from measurement_candidates").fetchone()[0] == 12
    assert diane_client.get(f"/api/documents/{doc_id}").json()["state"] == "processing"
    # Once the abandoned claim's lease runs out, the job is picked up again.
    assert process_pending_jobs(database_url, store=store, now=T0 + timedelta(hours=1)) == 1
    assert diane_client.get(f"/api/documents/{doc_id}").json()["state"] == "ready_for_review"
    assert len(get_candidates(diane_client, doc_id)) == 12


def test_access_to_documents_and_candidates(
    diane_client, amisha_client, jordan_client, anon_client, make_member, store, database_url
):
    doc_id = run_upload_and_worker(diane_client, store, database_url)
    _, stranger = make_member("weaver")
    for path in (f"/api/documents/{doc_id}", f"/api/documents/{doc_id}/candidates",
                 f"/api/members/{DIANE_ID}/documents"):
        assert anon_client.get(path).status_code == 401
        assert amisha_client.get(path).status_code == 404, path
        assert stranger.get(path).status_code == 404, path
        assert jordan_client.get(path).status_code == 200, path  # assigned Weaver may read
        assert diane_client.get(path).headers["X-Plait-Demo-Data"] == "synthetic"
    assert amisha_client.post(f"/api/documents/{doc_id}/retry").status_code == 404
    assert stranger.post(f"/api/documents/{doc_id}/retry").status_code == 404
    assert jordan_client.post(f"/api/documents/{doc_id}/retry").status_code == 403


def test_list_and_detail_show_state_and_failure_details(diane_client, store, database_url):
    run_upload_and_worker(diane_client, store, database_url)
    run_upload_and_worker(diane_client, store, database_url, name="not_a_lab.pdf")
    docs = diane_client.get(f"/api/members/{DIANE_ID}/documents").json()["documents"]
    assert {d["original_filename"]: (d["state"], d["failure_reason"], d["attempts"]) for d in docs} == {
        "lab_panel_1.pdf": ("ready_for_review", None, 1),
        "not_a_lab.pdf": ("failed", "unsupported_format", 1),
    }
    assert all("storage_key" not in d for d in docs)


def one_doc_state(database_url):
    with psycopg.connect(database_url) as conn:
        doc = conn.execute("select state, attempts, notes, failure_reason from documents").fetchone()
        job = conn.execute("select status, attempts from extraction_jobs").fetchone()
        n = conn.execute("select count(*) from measurement_candidates").fetchone()[0]
    return doc, job, n


@pytest.mark.parametrize("late", ["succeeds", "transient", "unsupported"])
def test_a_late_worker_whose_lease_expired_cannot_overwrite_the_new_owner(
    diane_client, store, database_url, late
):
    from plait.extraction.router import RoutingExtractor
    from plait.extraction.types import RawCandidate, UnsupportedFormat

    upload(diane_client)
    t = soon()
    a_started, release_a = threading.Event(), threading.Event()

    class SlowA:
        def extract(self, data, media_type):
            a_started.set()
            assert release_a.wait(20)
            if late == "transient":
                raise TransientExtractorError("late timeout")
            if late == "unsupported":
                raise UnsupportedFormat("late")
            real = RoutingExtractor().extract(data, media_type)
            extra = RawCandidate(page=1, line_position=999, label="Ferritin", value_text="1",
                                 unit_text="ng/mL", date_text="2026-09-15", date_format=None,
                                 source_text="Ferritin 1 ng/mL (ref 15-150)", extraction_method="pdf_text")
            return ExtractionResult([*real.candidates[:1], extra], ["note from stale worker A"])

    errors = []

    def run_a():
        try:
            process_pending_jobs(database_url, store=store, extractors=SlowA(), now=t)
        except Exception as exc:  # pragma: no cover
            errors.append(exc)

    thread = threading.Thread(target=run_a)
    thread.start()
    assert a_started.wait(10)
    # B reclaims after A's lease ran out and finishes first.
    assert process_pending_jobs(database_url, store=store, now=t + timedelta(minutes=11)) == 1
    release_a.set()
    thread.join(20)
    assert not errors
    doc, job, n = one_doc_state(database_url)
    assert doc[0] == "ready_for_review" and doc[3] is None
    assert doc[1] == 2  # B was the second claim
    assert "note from stale worker A" not in json.dumps(doc[2])
    assert job == ("done", 2)
    assert n == 12
    with psycopg.connect(database_url) as conn:
        assert conn.execute("select count(*) from measurement_candidates where line_position = 999").fetchone()[0] == 0


def test_dedup_is_per_member_not_global(diane_client, amisha_client, database_url):
    a = upload(diane_client)
    b = upload(amisha_client, member_id=AMISHA_ID)
    assert a.status_code == 201 and b.status_code == 201
    assert a.json()["id"] != b.json()["id"]
    assert a.json()["owner_id"] == str(DIANE_ID) and b.json()["owner_id"] == str(AMISHA_ID)
    with psycopg.connect(database_url) as conn:
        assert conn.execute("select count(*) from extraction_jobs").fetchone()[0] == 2


def test_unknown_metric_is_dropped_and_noted_on_the_document(diane_client, store, database_url):
    from plait.extraction.types import RawCandidate

    def row(label, pos):
        return RawCandidate(page=1, line_position=pos, label=label, value_text="5", unit_text="U/L",
                            date_text="2026-09-15", date_format=None,
                            source_text=f"{label} 5 U/L (ref 1-9)", extraction_method="pdf_text")

    class Fixed:
        def extract(self, data, media_type):
            return ExtractionResult([row("Zorblax", 5), row("Ferritin", 6)], ["extractor note"])

    doc_id = upload(diane_client).json()["id"]
    process_pending_jobs(database_url, store=store, extractors=Fixed())
    doc = diane_client.get(f"/api/documents/{doc_id}").json()
    assert doc["state"] == "ready_for_review"
    assert any("Zorblax" in n for n in doc["notes"]) and "extractor note" in doc["notes"]
    labels = [c["document_label"] for c in get_candidates(diane_client, doc_id)]
    assert labels == ["Ferritin"]


def test_a_job_that_crashes_the_worker_every_time_ends_failed_after_three_claims(
    diane_client, store, database_url
):
    doc_id = upload(diane_client).json()["id"]

    class Crash(Exception):
        pass

    def crash():
        raise Crash

    base = soon()
    for i in range(3):
        with pytest.raises(Crash):
            process_pending_jobs(database_url, store=store, now=base + timedelta(hours=i), after_write=crash)
    process_pending_jobs(database_url, store=store, now=base + timedelta(hours=3))
    doc = diane_client.get(f"/api/documents/{doc_id}").json()
    assert (doc["state"], doc["failure_reason"], doc["attempts"]) == ("failed", "extractor_error", 3)


def test_worker_uses_the_database_clock_not_the_process_clock(diane_client, store, database_url, monkeypatch):
    import plait.worker as worker

    class Frozen:
        @staticmethod
        def now(tz=None):
            return datetime(2000, 1, 1, tzinfo=timezone.utc)

    monkeypatch.setattr(worker, "datetime", Frozen)
    upload(diane_client)
    assert process_pending_jobs(database_url, store=store) == 1
    assert one_doc_state(database_url)[0][0] == "ready_for_review"
    # Backoff is also measured from the database clock.
    upload(diane_client, name="lab_panel_2.pdf", source="lab_panel_2.pdf")
    process_pending_jobs(database_url, store=store, extractors=FlakyExtractor(failures=1))
    with psycopg.connect(database_url) as conn:
        gap = conn.execute(
            "select extract(epoch from next_attempt_at - now()) from extraction_jobs where attempts = 1 and status = 'queued'"
        ).fetchone()[0]
    assert 0 < gap <= 2


def test_identical_upload_that_loses_the_insert_race_returns_the_winner(
    diane_client, database_url, tmp_path, monkeypatch
):
    import plait.documents as documents

    winner = {}

    def count_pages_after_competing_insert(data):
        # Runs after the existing-document lookup and before the insert.
        import hashlib

        with psycopg.connect(database_url) as conn:
            winner["id"] = str(conn.execute(
                "insert into documents (owner_id, original_filename, media_type, size_bytes, sha256, storage_key) "
                "values (%s, 'winner.pdf', 'application/pdf', %s, %s, %s) returning id",
                (DIANE_ID, len(data), hashlib.sha256(data).hexdigest(), "f" * 32),
            ).fetchone()[0])
        return 2

    monkeypatch.setattr(documents, "count_pages", count_pages_after_competing_insert)
    r = upload(diane_client)
    assert r.status_code == 200 and r.json()["id"] == winner["id"]
    storage = tmp_path / "storage"
    assert not storage.exists() or list(storage.iterdir()) == []  # the loser's blob is removed
    with psycopg.connect(database_url) as conn:
        assert conn.execute("select count(*) from documents").fetchone()[0] == 1
