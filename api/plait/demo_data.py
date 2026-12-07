"""Load synthetic demo data: Diane's confirmed observations and one note from Jordan.

    uv run python -m plait.demo_data

Safe to run repeatedly: uploads are de-duplicated by SHA-256, only pending candidates are
accepted, and the note is inserted once. No model credential is used: the two lab panels are read
by the PDF text extractor from synthetic fixture PDFs (not marked simulated), and only the body
composition image goes through the labeled fixture adapter, so its values are marked simulated.
Candidates with blocking flags are left pending for the member. Refuses to run in production.
"""

import hashlib

import psycopg

from plait.documents import detect_media_type
from plait.extraction.pdf_text import count_pages
from plait.model_client import NoCredentialClient
from plait.review import BLOCKING
from plait.seed import DIANE_ID, JORDAN_ID, seed
from plait.settings import REPO_ROOT, Settings, load_env_file
from plait.storage import FileStore, LocalFileStore
from plait.worker import process_pending_jobs

FIXTURE_DIR = REPO_ROOT / "api" / "fixtures" / "synthetic"
DEMO_FILES = ("lab_panel_1.pdf", "lab_panel_2.pdf", "dexa_report.png")
NOTE_BODY = "Ferritin rose from 42 to 58 between panels; worth asking how she feels on long runs."


def _upload(conn: psycopg.Connection, store: FileStore, name: str) -> None:
    data = (FIXTURE_DIR / name).read_bytes()
    sha256 = hashlib.sha256(data).hexdigest()
    if conn.execute(
        "select 1 from documents where owner_id = %s and sha256 = %s", (DIANE_ID, sha256)
    ).fetchone():
        return
    media_type = detect_media_type(data)
    page_count = count_pages(data) if media_type == "application/pdf" else None
    key = store.put(data, media_type)
    row = conn.execute(
        "insert into documents (owner_id, original_filename, media_type, size_bytes, sha256, page_count, "
        "storage_key) values (%s, %s, %s, %s, %s, %s, %s) on conflict (owner_id, sha256) do nothing "
        "returning id",
        (DIANE_ID, name, media_type, len(data), sha256, page_count, key),
    ).fetchone()
    if row is None:
        store.delete(key)
        return
    conn.execute("insert into extraction_jobs (document_id) values (%s)", (row[0],))


def _accept_clean_candidates(conn: psycopg.Connection) -> None:
    """Confirm every pending candidate that needs no value from the member (no blocking flags)."""
    conn.execute(
        """insert into observations (member_id, candidate_id, metric_id, value, comparator, unit,
               measurement_date, aggregation, document_label, document_id, page, source_text,
               extraction_method, model_id, edited, confirmed_by, simulated)
           select d.owner_id, c.id, c.metric_id, c.value, c.comparator, c.unit, c.measurement_date,
               c.aggregation, c.document_label, c.document_id, c.page, c.source_text,
               c.extraction_method, c.model_id, false, d.owner_id, c.simulated
           from measurement_candidates c join documents d on d.id = c.document_id
           where d.owner_id = %s and c.review_status = 'pending' and d.state = 'ready_for_review'
             and not (c.flags && %s::text[])
           on conflict (candidate_id) do nothing""",
        (DIANE_ID, list(BLOCKING)),
    )
    conn.execute(
        "update measurement_candidates c set review_status = 'accepted' from observations o "
        "where o.candidate_id = c.id and c.review_status = 'pending'"
    )
    conn.execute(
        "update documents set state = 'added' where owner_id = %s and state = 'ready_for_review' "
        "and not exists (select 1 from measurement_candidates "
        "where document_id = documents.id and review_status = 'pending')",
        (DIANE_ID,),
    )


def load_demo_data(database_url: str, store: FileStore) -> None:
    seed(database_url)  # migrates, then seeds the three demo accounts and the assignment
    with psycopg.connect(database_url) as conn:
        for name in DEMO_FILES:
            _upload(conn, store, name)
    process_pending_jobs(database_url, store=store, model_client=NoCredentialClient())
    with psycopg.connect(database_url) as conn:
        _accept_clean_candidates(conn)
        conn.execute(
            "insert into review_notes (member_id, author_id, body) select %s, %s, %s "
            "where not exists (select 1 from review_notes where member_id = %s and author_id = %s and body = %s)",
            (DIANE_ID, JORDAN_ID, NOTE_BODY, DIANE_ID, JORDAN_ID, NOTE_BODY),
        )


def main() -> None:
    load_env_file()
    settings = Settings.from_env()
    if settings.env == "production":
        raise SystemExit("demo data is for development only; PLAIT_ENV is production")
    load_demo_data(settings.database_url, LocalFileStore(settings.storage_dir))
    print("demo data loaded")


if __name__ == "__main__":
    main()
