"""Confirmed measurements: latest per metric, comparable history, and private source pages."""

from typing import Any
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Response
from psycopg.rows import dict_row

from plait.access import can_access_member
from plait.pages import render_pdf_page
from plait.storage import LocalFileStore

NO_STORE = "private, no-store"

# Dated observations first (newest first); undated ones (interval-only) sort after every
# dated one, then newest confirmation first, so an undated value never displaces a dated one.
_LATEST_ORDER = "measurement_date desc nulls last, confirmed_at desc, id"


def source_link(document_id: Any, page: int) -> str:
    return f"/api/documents/{document_id}/pages/{page}/preview"


def measurement_json(row: dict[str, Any]) -> dict[str, Any]:
    def day(d):
        return d.isoformat() if d else None

    return {
        "observation_id": str(row["id"]),
        "metric_id": row["metric_id"],
        "value": None if row["value"] is None else float(row["value"]),
        "comparator": row["comparator"],
        "unit": row["unit"],
        "measurement_date": day(row["measurement_date"]),
        "interval_start": day(row["interval_start"]),
        "interval_end": day(row["interval_end"]),
        "aggregation": row["aggregation"],
        "source_type": "uploaded_document",
        "document_id": str(row["document_id"]),
        "page": row["page"],
        "source_link": source_link(row["document_id"], row["page"]),
        "document_label": row["document_label"],
        "extraction_method": row["extraction_method"],
        "model_id": row["model_id"],
        "edited": row["edited"],
        "simulated": row["simulated"],
    }


def build_router() -> APIRouter:
    # Imported here so plait.app can include this router without a circular import.
    from plait.app import DEMO_HEADER, Caller, current_caller, get_conn, get_settings, mark_demo_data

    router = APIRouter(prefix="/api", dependencies=[Depends(mark_demo_data)])

    def get_store(settings=Depends(get_settings)) -> LocalFileStore:
        return LocalFileStore(settings.storage_dir)

    def require_member_access(conn, caller: Caller, member_id: UUID) -> None:
        if not can_access_member(conn, caller.id, caller.role, member_id):
            raise HTTPException(404, "not found")

    @router.get("/members/{member_id}/measurements")
    def list_measurements(
        member_id: UUID,
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
    ) -> dict:
        require_member_access(conn, caller, member_id)
        rows = conn.cursor(row_factory=dict_row).execute(
            f"select distinct on (metric_id) * from observations where member_id = %s "
            f"order by metric_id, {_LATEST_ORDER}",
            (member_id,),
        ).fetchall()
        return {"measurements": [measurement_json(r) for r in rows]}

    @router.get("/members/{member_id}/metrics/{metric_id}/history")
    def metric_history(
        member_id: UUID,
        metric_id: str,
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
    ) -> dict:
        require_member_access(conn, caller, member_id)
        rows = conn.cursor(row_factory=dict_row).execute(
            "select * from observations where member_id = %s and metric_id = %s "
            "order by coalesce(measurement_date, interval_end, interval_start) asc nulls first, "
            "confirmed_at asc, id",
            (member_id, metric_id),
        ).fetchall()
        # Series are keyed by (unit, aggregation); values are never converted between units.
        series: dict[tuple, dict[str, Any]] = {}
        for row in rows:
            key = (row["unit"], row["aggregation"])
            entry = series.setdefault(
                key, {"unit": row["unit"], "aggregation": row["aggregation"], "points": []}
            )
            entry["points"].append(measurement_json(row))
        out = []
        for entry in series.values():
            dates = {p["measurement_date"] for p in entry["points"] if p["measurement_date"]}
            entry["is_trend"] = len(dates) >= 2
            out.append(entry)
        return {"metric_id": metric_id, "series": out}

    @router.get("/documents/{document_id}/pages/{page}/preview")
    def preview_page(
        document_id: UUID,
        page: int,
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
        store: LocalFileStore = Depends(get_store),
    ) -> Response:
        doc = conn.cursor(row_factory=dict_row).execute(
            "select owner_id, media_type, page_count, storage_key from documents where id = %s",
            (document_id,),
        ).fetchone()
        if doc is None or not can_access_member(conn, caller.id, caller.role, doc["owner_id"]):
            raise HTTPException(404, "not found")
        if page < 1 or page > (doc["page_count"] or 1):
            raise HTTPException(404, "not found")
        if caller.role == "weaver":
            backed = conn.execute(
                "select 1 from observations where document_id = %s and page = %s and member_id = %s",
                (document_id, page, doc["owner_id"]),
            ).fetchone()
            if backed is None:
                raise HTTPException(404, "not found")
        try:
            data = store.get(doc["storage_key"])
        except (OSError, ValueError):
            raise HTTPException(404, "not found")
        headers = {"Cache-Control": NO_STORE, DEMO_HEADER: "synthetic"}
        if doc["media_type"] == "application/pdf":
            png = render_pdf_page(data, page)
            if png is None:
                raise HTTPException(404, "not found")
            return Response(png, media_type="image/png", headers=headers)
        if page != 1:
            raise HTTPException(404, "not found")
        return Response(data, media_type=doc["media_type"], headers=headers)

    return router
