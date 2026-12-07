"""Document upload, state and candidate routes."""

import hashlib
from datetime import timezone
from typing import Any
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from psycopg.rows import dict_row

from plait.access import can_access_member
from plait.extraction.pdf_text import count_pages
from plait.storage import LocalFileStore

MAX_BYTES = 15 * 1024 * 1024
IMAGE_NOTE = "Image support arrives with A4"

_DOC_COLUMNS = (
    "id, owner_id, original_filename, media_type, size_bytes, sha256, page_count, uploaded_at, "
    "state, failure_reason, attempts, notes"
)


def detect_media_type(data: bytes) -> str | None:
    if data.startswith(b"%PDF-"):
        return "application/pdf"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    return None


def document_json(row: dict[str, Any]) -> dict[str, Any]:
    out = {
        "id": str(row["id"]),
        "owner_id": str(row["owner_id"]),
        "original_filename": row["original_filename"],
        "media_type": row["media_type"],
        "size_bytes": row["size_bytes"],
        "sha256": row["sha256"],
        "page_count": row["page_count"],
        "uploaded_at": row["uploaded_at"].astimezone(timezone.utc).isoformat(),
        "state": row["state"],
        "failure_reason": row["failure_reason"],
        "attempts": row["attempts"],
        "notes": row["notes"],
    }
    if row["state"] == "failed" and row["failure_reason"] == "unsupported_format":
        if row["media_type"].startswith("image/"):
            out["message"] = IMAGE_NOTE
    return out


def candidate_json(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(row["id"]),
        "document_id": str(row["document_id"]),
        "page": row["page"],
        "line_position": row["line_position"],
        "metric_id": row["metric_id"],
        "document_label": row["document_label"],
        "value": None if row["value"] is None else float(row["value"]),
        "comparator": row["comparator"],
        "unit": row["unit"],
        "measurement_date": row["measurement_date"].isoformat() if row["measurement_date"] else None,
        "raw_date_text": row["raw_date_text"],
        "aggregation": row["aggregation"],
        "source_text": row["source_text"],
        "extraction_method": row["extraction_method"],
        "model_id": row["model_id"],
        "review_status": row["review_status"],
        "flags": row["flags"],
    }


def build_router() -> APIRouter:
    # Imported here so plait.app can include this router without a circular import.
    from plait.app import Caller, current_caller, get_conn, get_settings, mark_demo_data

    router = APIRouter(prefix="/api", dependencies=[Depends(mark_demo_data)])

    def get_store(settings=Depends(get_settings)) -> LocalFileStore:
        return LocalFileStore(settings.storage_dir)

    def fetch_document(conn, caller: Caller, document_id: UUID) -> dict[str, Any]:
        row = conn.cursor(row_factory=dict_row).execute(
            f"select {_DOC_COLUMNS} from documents where id = %s", (document_id,)
        ).fetchone()
        if row is None or not can_access_member(conn, caller.id, caller.role, row["owner_id"]):
            raise HTTPException(404, "not found")
        return row

    @router.post("/members/{member_id}/documents", status_code=201)
    def upload_document(
        member_id: UUID,
        response: Response,
        file: UploadFile | None = File(None),
        synthetic_confirmed: str = Form(""),
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
        store: LocalFileStore = Depends(get_store),
    ):
        if not can_access_member(conn, caller.id, caller.role, member_id):
            raise HTTPException(404, "not found")
        if caller.role == "weaver":
            raise HTTPException(403, "only the member can upload their documents")
        if synthetic_confirmed.strip().lower() != "true":
            raise HTTPException(422, "synthetic_confirmed=true is required")
        if file is None:
            raise HTTPException(422, "file is required")
        data = file.file.read(MAX_BYTES + 1)
        if not data:
            raise HTTPException(422, "file is empty")
        if len(data) > MAX_BYTES:
            raise HTTPException(413, "file is larger than 15 MB")
        media_type = detect_media_type(data)
        if media_type is None:
            raise HTTPException(415, "only PDF, PNG and JPEG are accepted")

        sha256 = hashlib.sha256(data).hexdigest()
        cols = conn.cursor(row_factory=dict_row)
        existing = cols.execute(
            f"select {_DOC_COLUMNS} from documents where owner_id = %s and sha256 = %s",
            (member_id, sha256),
        ).fetchone()
        if existing is not None:
            conn.commit()
            response.status_code = 200
            return document_json(existing)

        page_count = count_pages(data) if media_type == "application/pdf" else None
        key = store.put(data, media_type)
        try:
            with conn.transaction():
                row = cols.execute(
                    f"""insert into documents (owner_id, original_filename, media_type, size_bytes,
                                              sha256, page_count, storage_key)
                        values (%s, %s, %s, %s, %s, %s, %s)
                        on conflict (owner_id, sha256) do nothing
                        returning {_DOC_COLUMNS}""",
                    (member_id, (file.filename or "upload")[:255], media_type, len(data), sha256, page_count, key),
                ).fetchone()
                if row is not None:
                    conn.execute("insert into extraction_jobs (document_id) values (%s)", (row["id"],))
        except Exception:
            store.delete(key)
            raise
        if row is None:  # lost a race with an identical upload
            store.delete(key)
            row = cols.execute(
                f"select {_DOC_COLUMNS} from documents where owner_id = %s and sha256 = %s",
                (member_id, sha256),
            ).fetchone()
            conn.commit()
            response.status_code = 200
            return document_json(row)
        conn.commit()
        return document_json(row)

    @router.get("/members/{member_id}/documents")
    def list_documents(
        member_id: UUID,
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
    ) -> dict:
        if not can_access_member(conn, caller.id, caller.role, member_id):
            raise HTTPException(404, "not found")
        rows = conn.cursor(row_factory=dict_row).execute(
            f"select {_DOC_COLUMNS} from documents where owner_id = %s order by uploaded_at desc, id",
            (member_id,),
        ).fetchall()
        return {"documents": [document_json(r) for r in rows]}

    @router.get("/documents/{document_id}")
    def get_document(
        document_id: UUID,
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
    ) -> dict:
        return document_json(fetch_document(conn, caller, document_id))

    @router.post("/documents/{document_id}/retry")
    def retry_document(
        document_id: UUID,
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
    ) -> dict:
        fetch_document(conn, caller, document_id)  # 404 if not visible
        if caller.role == "weaver":
            raise HTTPException(403, "only the member can retry their documents")
        with conn.transaction():
            row = conn.cursor(row_factory=dict_row).execute(
                f"update documents set state = 'uploaded', failure_reason = null, attempts = 0 "
                f"where id = %s and state = 'failed' returning {_DOC_COLUMNS}",
                (document_id,),
            ).fetchone()
            if row is None:
                raise HTTPException(409, "only a failed document can be retried")
            conn.execute(
                "update extraction_jobs set status = 'queued', attempts = 0, next_attempt_at = now(), "
                "locked_at = null, last_error = null where document_id = %s",
                (document_id,),
            )
        conn.commit()
        return document_json(row)

    @router.get("/documents/{document_id}/candidates")
    def list_candidates(
        document_id: UUID,
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
    ) -> dict:
        fetch_document(conn, caller, document_id)
        rows = conn.cursor(row_factory=dict_row).execute(
            "select * from measurement_candidates where document_id = %s order by page, line_position",
            (document_id,),
        ).fetchall()
        return {"candidates": [candidate_json(r) for r in rows]}

    return router
