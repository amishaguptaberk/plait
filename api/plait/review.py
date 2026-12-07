"""Review of extracted candidates: accept, edit or exclude; confirmed observations."""

from datetime import timezone
from typing import Any
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Response
from psycopg.rows import dict_row
from pydantic import BaseModel, ConfigDict

from plait.access import can_access_member
from plait.extraction.validation import parse_date, parse_unit, parse_value

CONFIRMATION_LABEL = "Accepting records that this value matches your document. It is not clinical validation."

# Which reviewable field each blocking flag needs. An edited unit also fixes unit_unrecognized.
BLOCKING = {
    "unreadable_value": "value",
    "missing_unit": "unit",
    "unit_unrecognized": "unit",
    "missing_date": "measurement_date",
    "ambiguous_date": "measurement_date",
}
FIELD_ORDER = ("value", "unit", "measurement_date")


class Edits(BaseModel):
    model_config = ConfigDict(extra="forbid")
    value: str | None = None
    unit: str | None = None
    measurement_date: str | None = None


class AcceptBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    edits: Edits | None = None


def observation_json(row: dict[str, Any]) -> dict[str, Any]:
    def day(d):
        return d.isoformat() if d else None

    return {
        "id": str(row["id"]),
        "member_id": str(row["member_id"]),
        "candidate_id": str(row["candidate_id"]),
        "metric_id": row["metric_id"],
        "value": None if row["value"] is None else float(row["value"]),
        "comparator": row["comparator"],
        "unit": row["unit"],
        "measurement_date": day(row["measurement_date"]),
        "interval_start": day(row["interval_start"]),
        "interval_end": day(row["interval_end"]),
        "aggregation": row["aggregation"],
        "document_label": row["document_label"],
        "document_id": str(row["document_id"]),
        "page": row["page"],
        "source_text": row["source_text"],
        "extraction_method": row["extraction_method"],
        "model_id": row["model_id"],
        "edited": row["edited"],
        "simulated": row["simulated"],
        "confirmed_by": str(row["confirmed_by"]),
        "confirmed_at": row["confirmed_at"].astimezone(timezone.utc).isoformat(),
    }


def build_router() -> APIRouter:
    # Imported here so plait.app can include this router without a circular import.
    from plait.app import Caller, current_caller, get_conn, mark_demo_data

    router = APIRouter(prefix="/api", dependencies=[Depends(mark_demo_data)])

    def lock_candidate(conn, caller: Caller, candidate_id: UUID) -> dict[str, Any]:
        """Lock the candidate row; 404 if not visible, 403 if the caller may not review."""
        row = conn.cursor(row_factory=dict_row).execute(
            "select c.*, d.owner_id, d.state as document_state from measurement_candidates c "
            "join documents d on d.id = c.document_id where c.id = %s for update of c",
            (candidate_id,),
        ).fetchone()
        if row is None or not can_access_member(conn, caller.id, caller.role, row["owner_id"]):
            raise HTTPException(404, "not found")
        if caller.role != "member":
            raise HTTPException(403, "only the member can review their candidates")
        return row

    def require_reviewable_document(cand: dict[str, Any]) -> None:
        if cand["document_state"] not in ("ready_for_review", "added"):
            raise HTTPException(409, "the document is not ready for review")

    def settle_document(conn, document_id: UUID) -> None:
        conn.execute(
            "update documents set state = 'added' where id = %s and state = 'ready_for_review' "
            "and not exists (select 1 from measurement_candidates "
            "where document_id = %s and review_status = 'pending')",
            (document_id, document_id),
        )

    def apply_edits(cand: dict[str, Any], edits: Edits) -> dict[str, Any]:
        provided = {f: getattr(edits, f) for f in FIELD_ORDER if getattr(edits, f) is not None}
        if not provided:
            raise HTTPException(422, "an edit needs at least one of value, unit or measurement_date")
        out = {"value": cand["value"], "comparator": cand["comparator"], "unit": cand["unit"],
               "measurement_date": cand["measurement_date"]}
        invalid: list[str] = []
        if "value" in provided:
            value, comparator, flags = parse_value(provided["value"])
            if flags:
                invalid.append("value")
            out["value"], out["comparator"] = value, comparator
        if "unit" in provided:
            unit, flags = parse_unit(cand["metric_id"], provided["unit"])
            if flags:
                invalid.append("unit")
            out["unit"] = unit
        if "measurement_date" in provided:
            measured, _, flags = parse_date(provided["measurement_date"], None)
            if flags:
                invalid.append("measurement_date")
            out["measurement_date"] = measured
        if invalid:
            raise HTTPException(422, {"invalid": invalid})
        out["covered"] = set(provided)
        return out

    @router.post("/candidates/{candidate_id}/accept")
    def accept_candidate(
        candidate_id: UUID,
        response: Response,
        body: AcceptBody | None = None,
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
    ) -> dict:
        edits = body.edits if body else None
        with conn.transaction():
            cand = lock_candidate(conn, caller, candidate_id)
            if cand["review_status"] == "accepted" and edits is None:
                existing = conn.cursor(row_factory=dict_row).execute(
                    "select * from observations where candidate_id = %s", (candidate_id,)
                ).fetchone()
                response.status_code = 200
                return {**observation_json(existing), "confirmation_label": CONFIRMATION_LABEL}
            if cand["review_status"] != "pending":
                raise HTTPException(409, "this candidate has already been reviewed")
            require_reviewable_document(cand)

            fields = {"value": cand["value"], "comparator": cand["comparator"], "unit": cand["unit"],
                      "measurement_date": cand["measurement_date"]}
            covered: set[str] = set()
            if edits is not None:
                applied = apply_edits(cand, edits)
                covered = applied.pop("covered")
                fields = applied
            needs = {BLOCKING[f] for f in cand["flags"] if f in BLOCKING} - covered
            if needs:
                raise HTTPException(422, {"needs_values": [f for f in FIELD_ORDER if f in needs]})

            obs = conn.cursor(row_factory=dict_row).execute(
                """insert into observations (member_id, candidate_id, metric_id, value, comparator, unit,
                       measurement_date, aggregation, document_label, document_id, page, source_text,
                       extraction_method, model_id, edited, confirmed_by, simulated)
                   values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                   on conflict (candidate_id) do nothing returning *""",
                (cand["owner_id"], candidate_id, cand["metric_id"], fields["value"], fields["comparator"],
                 fields["unit"], fields["measurement_date"], cand["aggregation"], cand["document_label"],
                 cand["document_id"], cand["page"], cand["source_text"], cand["extraction_method"],
                 cand["model_id"], edits is not None, caller.id, cand["simulated"]),
            ).fetchone()
            if obs is None:  # unreachable while the candidate row is locked; kept as a safety net
                obs = conn.cursor(row_factory=dict_row).execute(
                    "select * from observations where candidate_id = %s", (candidate_id,)
                ).fetchone()
            conn.execute(
                "update measurement_candidates set review_status = %s where id = %s",
                ("edited" if edits is not None else "accepted", candidate_id),
            )
            settle_document(conn, cand["document_id"])
        conn.commit()
        response.status_code = 201
        return {**observation_json(obs), "confirmation_label": CONFIRMATION_LABEL}

    @router.post("/candidates/{candidate_id}/exclude")
    def exclude_candidate(
        candidate_id: UUID,
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
    ) -> dict:
        with conn.transaction():
            cand = lock_candidate(conn, caller, candidate_id)
            if cand["review_status"] != "pending":
                raise HTTPException(409, "this candidate has already been reviewed")
            require_reviewable_document(cand)
            conn.execute(
                "update measurement_candidates set review_status = 'excluded' where id = %s", (candidate_id,)
            )
            settle_document(conn, cand["document_id"])
        conn.commit()
        return {"id": str(candidate_id), "review_status": "excluded"}

    @router.get("/members/{member_id}/observations")
    def list_observations(
        member_id: UUID,
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
    ) -> dict:
        if not can_access_member(conn, caller.id, caller.role, member_id):
            raise HTTPException(404, "not found")
        rows = conn.cursor(row_factory=dict_row).execute(
            "select * from observations where member_id = %s "
            "order by measurement_date desc nulls last, confirmed_at desc, id",
            (member_id,),
        ).fetchall()
        return {"observations": [observation_json(r) for r in rows], "confirmation_label": CONFIRMATION_LABEL}

    return router
