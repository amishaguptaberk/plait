"""Extraction worker.

    uv run python -m plait.worker [--once] [--interval SECONDS]

Claiming: a due job is claimed with `for update skip locked` in a short transaction, so
concurrent workers never take the same job. The claim stamps a fresh `claim_id` token and
`locked_at`, and counts the attempt immediately ("attempts at claim").

Lease: a claim not finished within LEASE is presumed dead and another worker process may
reclaim it (new token, attempts + 1). Every write a worker makes for a job (candidates,
done, failed, retry) is conditional on `status = 'running'` and its own token; a worker
that lost its lease finds no matching row and discards its result without touching the
document.

Attempts: because attempts are counted at claim, a job that hangs or kills its worker is
reclaimed at most MAX_ATTEMPTS times and then ends failed / extractor_error.

Extractors run inline, with no in-process timeout. They must bound their own runtime well
below LEASE (the model-backed extractor uses a client with an HTTP timeout and a time budget). A hung
worker process is recovered by lease reclaim in another process.
"""

import argparse
import time
import uuid
from datetime import datetime, timedelta
from typing import Callable

import psycopg

from plait.extraction.fixture_adapter import FixtureExtractor
from plait.extraction.router import RoutingExtractor
from plait.extraction.types import (
    Extractor,
    SimulatedExtractorUnknownDocument,
    TransientExtractorError,
    UnreadableDocument,
    UnsupportedFormat,
)
from plait.extraction.validation import validate_candidates
from plait.extraction.vision import VisionExtractor
from plait.model_client import ModelClient, get_model_client
from plait.settings import Settings, load_env_file
from plait.storage import FileStore, LocalFileStore

MAX_ATTEMPTS = 3
LEASE = timedelta(minutes=10)

# `now` is None in production: every timestamp then comes from the database clock.
_NOW = "coalesce(%(now)s::timestamptz, now())"


def build_extractor(settings: Settings, client: ModelClient | None = None) -> RoutingExtractor:
    """The format router. With a model credential the visual path reads pages with the model;
    without one it is the labeled fixture adapter."""
    client = client if client is not None else get_model_client(settings)
    visual = VisionExtractor(client, settings.model) if client.has_credential else FixtureExtractor()
    return RoutingExtractor(visual=visual)


def backoff_seconds(attempts: int) -> int:
    return 2**attempts


def _claim(conn: psycopg.Connection, now: datetime | None):
    """Claim one due job. Attempts are counted here, so a job that kills its worker every
    time runs out of attempts instead of being reclaimed forever."""
    claim_id = uuid.uuid4()
    with conn.transaction():
        while True:
            row = conn.execute(
                f"""
                select j.id, j.document_id, j.attempts, d.storage_key, d.media_type, j.status
                from extraction_jobs j join documents d on d.id = j.document_id
                where (j.status = 'queued' and j.next_attempt_at <= {_NOW})
                   or (j.status = 'running' and j.locked_at <= {_NOW} - %(lease)s)
                order by j.next_attempt_at
                limit 1
                for update of j skip locked
                """,
                {"now": now, "lease": LEASE},
            ).fetchone()
            if row is None:
                return None
            job_id, document_id, attempts, _key, _type, status = row
            if status == "running" and attempts >= MAX_ATTEMPTS:
                # Abandoned on its last attempt too: give up rather than run it again.
                conn.execute(
                    "update extraction_jobs set status = 'failed', locked_at = null, claim_id = null, "
                    "last_error = 'worker lost during the final attempt' where id = %s",
                    (job_id,),
                )
                conn.execute(
                    "update documents set state = 'failed', failure_reason = 'extractor_error', "
                    "attempts = %s where id = %s",
                    (attempts, document_id),
                )
                continue
            break
        conn.execute(
            f"update extraction_jobs set status = 'running', locked_at = {_NOW}, claim_id = %(claim)s, "
            "attempts = attempts + 1 where id = %(id)s",
            {"now": now, "claim": claim_id, "id": job_id},
        )
        conn.execute(
            "update documents set state = 'processing', attempts = %s where id = %s",
            (attempts + 1, document_id),
        )
    return job_id, document_id, attempts + 1, _key, _type, claim_id


def _owns(conn, job_id, claim_id) -> bool:
    row = conn.execute(
        "select 1 from extraction_jobs where id = %s and status = 'running' and claim_id = %s for update",
        (job_id, claim_id),
    ).fetchone()
    return row is not None


def _fail(conn, job_id, claim_id, document_id, attempts, reason, error, *, final: bool, now):
    with conn.transaction():
        if final:
            cur = conn.execute(
                "update extraction_jobs set status = 'failed', last_error = %s, locked_at = null, "
                "claim_id = null where id = %s and status = 'running' and claim_id = %s",
                (error, job_id, claim_id),
            )
        else:
            cur = conn.execute(
                f"update extraction_jobs set status = 'queued', last_error = %(error)s, locked_at = null, "
                f"claim_id = null, next_attempt_at = {_NOW} + make_interval(secs => %(secs)s) "
                "where id = %(id)s and status = 'running' and claim_id = %(claim)s",
                {"error": error, "now": now, "secs": backoff_seconds(attempts), "id": job_id, "claim": claim_id},
            )
        if cur.rowcount == 0:
            return  # lease lost: the new owner decides this document's state
        if final:
            conn.execute(
                "update documents set state = 'failed', failure_reason = %s, attempts = %s where id = %s",
                (reason, attempts, document_id),
            )
        else:
            conn.execute(
                "update documents set state = 'uploaded', attempts = %s where id = %s",
                (attempts, document_id),
            )


def _process_one(conn, job, *, store, extractor, now, after_write) -> None:
    job_id, document_id, attempts, storage_key, media_type, claim_id = job
    try:
        result = extractor.extract(store.get(storage_key), media_type)
        candidates, rejected = validate_candidates(result.candidates)
        notes = [*result.notes, *rejected]
    except UnsupportedFormat as exc:
        _fail(conn, job_id, claim_id, document_id, attempts, "unsupported_format", str(exc), final=True, now=now)
        return
    except UnreadableDocument as exc:
        _fail(conn, job_id, claim_id, document_id, attempts, "unreadable_document", str(exc), final=True, now=now)
        return
    except SimulatedExtractorUnknownDocument as exc:
        _fail(
            conn, job_id, claim_id, document_id, attempts, "simulated_extractor_unknown_document", str(exc),
            final=True, now=now,
        )
        return
    except Exception as exc:  # transient, or unexpected: retry with backoff, then give up
        error = f"{type(exc).__name__}: {exc}"
        _fail(
            conn, job_id, claim_id, document_id, attempts, "extractor_error", error,
            final=attempts >= MAX_ATTEMPTS, now=now,
        )
        return

    # Candidates are written in their own transaction; a crash before the state update
    # leaves them behind, and the unique key makes the rerun a no-op for them.
    with conn.transaction():
        if not _owns(conn, job_id, claim_id):
            return
        for c in candidates:
            conn.execute(
                """
                insert into measurement_candidates
                  (document_id, page, line_position, metric_id, document_label, value, comparator,
                   unit, measurement_date, raw_date_text, aggregation, source_text,
                   extraction_method, model_id, flags, simulated)
                values (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                on conflict (document_id, page, line_position) do nothing
                """,
                (
                    document_id, c.page, c.line_position, c.metric_id, c.document_label, c.value,
                    c.comparator, c.unit, c.measurement_date, c.raw_date_text, c.aggregation,
                    c.source_text, c.extraction_method, c.model_id, c.flags, c.simulated,
                ),
            )
    if after_write is not None:
        after_write()
    with conn.transaction():
        cur = conn.execute(
            "update extraction_jobs set status = 'done', locked_at = null, claim_id = null, last_error = null "
            "where id = %s and status = 'running' and claim_id = %s",
            (job_id, claim_id),
        )
        if cur.rowcount == 0:
            return  # lease lost while extracting: the new owner's result stands
        conn.execute(
            "update documents set state = 'ready_for_review', failure_reason = null, attempts = %s, "
            "notes = %s::jsonb, simulated = %s where id = %s",
            (attempts, psycopg.types.json.Jsonb(notes), result.simulated, document_id),
        )


def process_pending_jobs(
    database_url: str,
    *,
    store: FileStore,
    extractors: Extractor | None = None,
    model_client: ModelClient | None = None,
    now: datetime | None = None,
    max_jobs: int | None = None,
    after_write: Callable[[], None] | None = None,
) -> int:
    """Process due jobs until none are left (or `max_jobs`). Returns how many were processed.

    `extractors` is the extractor to use (default: the format router built from the process
    settings and `model_client`, itself defaulting to the configured gateway client or the
    no-credential stand-in). `after_write` is a test hook called after candidates are stored
    and before the state update.
    """
    extractor = extractors or build_extractor(Settings.from_env(), model_client)
    done = 0
    with psycopg.connect(database_url, autocommit=True) as conn:
        while max_jobs is None or done < max_jobs:
            job = _claim(conn, now)
            if job is None:
                break
            _process_one(conn, job, store=store, extractor=extractor, now=now, after_write=after_write)
            done += 1
    return done


def main() -> None:
    parser = argparse.ArgumentParser(description="Process pending extraction jobs")
    parser.add_argument("--once", action="store_true", help="drain the queue once and exit")
    parser.add_argument("--interval", type=float, default=2.0, help="poll interval in seconds")
    args = parser.parse_args()
    load_env_file()
    settings = Settings.from_env()
    store = LocalFileStore(settings.storage_dir)
    client = get_model_client(settings)
    if settings.env == "production" and not client.has_credential:
        raise SystemExit(
            "PLAIT_ENV=production requires PLAIT_LLM_AUTH_TOKEN: the fixture extractor is demo-only "
            "and must not process real uploads"
        )
    extractor = build_extractor(settings, client)
    while True:
        count = process_pending_jobs(settings.database_url, store=store, extractors=extractor)
        if count:
            print(f"processed {count} job(s)", flush=True)
        if args.once:
            return
        time.sleep(args.interval)


if __name__ == "__main__":
    main()
