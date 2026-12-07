"""Weaver views: assigned members, member overview, review notes and the labeled AI brief."""

import json
from datetime import timezone
from typing import Any
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Response
from psycopg.rows import dict_row
from pydantic import BaseModel, Field

from plait.access import can_access_member
from plait.measurements import source_link
from plait.model_client import (
    ModelAuthError,
    ModelBadResponse,
    ModelClient,
    ModelCreditsError,
    ModelTransientError,
    ModelUnavailable,
)
from plait.review import observation_json

PROMPT_VERSION = "weaver-brief-v1"
BRIEF_LABEL = "AI suggestion"
BRIEF_KIND = "weaver_brief"
BRIEF_MAX_TOKENS = 2000

NO_CREDENTIAL_REASON = "No model credential is configured, so a brief can't be drafted."
NO_OBSERVATIONS_REASON = "No confirmed observations yet."
CITATION_FAILURE = "The brief cited observations that don't exist, so it wasn't saved."
MODEL_FAILURE = "The brief couldn't be drafted right now. Try again shortly."

# Assessment-derived sections stay null until the assessment tickets (#4 and #7) land.
NOT_YET_AVAILABLE = ["goals", "why", "constraints", "preferred_support", "preferences", "pain", "self_reported_score"]

BRIEF_SYSTEM = (
    "You write a short brief for a wellness coach from a list of a member's confirmed observations. "
    "Summarize only the observations given. Cite the observation ids that support every point, using "
    "the exact ids provided. Do not diagnose and do not give treatment advice. Say plainly when data "
    "is missing or too sparse to say anything."
)

BRIEF_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["summary", "points"],
    "properties": {
        "summary": {"type": "string"},
        "points": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": ["text", "observation_ids"],
                "properties": {
                    "text": {"type": "string"},
                    "observation_ids": {"type": "array", "items": {"type": "string"}},
                },
            },
        },
    },
}


class NoteBody(BaseModel):
    body: str = Field(min_length=1, max_length=4000)


def note_json(row: dict[str, Any]) -> dict[str, Any]:
    def stamp(t):
        return t.astimezone(timezone.utc).isoformat() if t else None

    return {
        "id": str(row["id"]),
        "member_id": str(row["member_id"]),
        "author_id": str(row["author_id"]),
        "author_name": row["author_name"],
        "body": row["body"],
        "created_at": stamp(row["created_at"]),
        "edited_at": stamp(row["edited_at"]),
    }


def suggestion_json(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(row["id"]),
        "kind": row["kind"],
        "label": BRIEF_LABEL,
        "summary": row["summary"],
        "points": row["points"],
        "cited_observation_ids": [str(i) for i in row["cited_observation_ids"]],
        "model_id": row["model_id"],
        "prompt_version": row["prompt_version"],
        "created_at": row["created_at"].astimezone(timezone.utc).isoformat(),
    }


def _model_input(rows: list[dict[str, Any]]) -> str:
    """The only member data the model sees: confirmed observations, no sources or identity."""
    return json.dumps(
        [
            {
                "id": str(r["id"]),
                "metric": r["metric_id"],
                "value": None if r["value"] is None else float(r["value"]),
                "comparator": r["comparator"],
                "unit": r["unit"],
                "date": r["measurement_date"].isoformat() if r["measurement_date"] else None,
                "aggregation": r["aggregation"],
                "edited": r["edited"],
                "simulated": r["simulated"],
            }
            for r in rows
        ],
        separators=(",", ":"),
    )


def _valid_citations(draft: Any, allowed: set[str]) -> list[str] | None:
    """The distinct cited ids if every point cites at least one of the member's confirmed
    observations and every citation resolves to one, else None. Rewrites the ids in the draft's
    points to their normalised form so stored points and cited ids agree."""
    try:
        cited: list[str] = []
        if not draft["points"]:
            return None
        for point in draft["points"]:
            if not point["observation_ids"]:
                return None
            normalised = []
            for raw in point["observation_ids"]:
                try:
                    obs_id = str(UUID(raw))
                except (ValueError, AttributeError, TypeError):
                    return None
                if obs_id not in allowed:
                    return None
                normalised.append(obs_id)
                if obs_id not in cited:
                    cited.append(obs_id)
            point["observation_ids"] = normalised
        if not isinstance(draft["summary"], str):
            return None
        return cited
    except (KeyError, TypeError):
        return None


def build_router() -> APIRouter:
    # Imported here so plait.app can include this router without a circular import.
    from plait.app import Caller, current_caller, get_conn, get_model, get_settings, mark_demo_data

    router = APIRouter(prefix="/api", dependencies=[Depends(mark_demo_data)])

    def require_visible(conn, caller: Caller, member_id: UUID) -> None:
        if not can_access_member(conn, caller.id, caller.role, member_id):
            raise HTTPException(404, "not found")

    def require_weaver(caller: Caller) -> None:
        if caller.role != "weaver":
            raise HTTPException(403, "only the assigned Weaver can do this")

    def fetch_note(conn, note_id: UUID) -> dict[str, Any] | None:
        return conn.cursor(row_factory=dict_row).execute(
            "select n.*, m.display_name as author_name from review_notes n "
            "join members m on m.id = n.author_id where n.id = %s",
            (note_id,),
        ).fetchone()

    @router.get("/weaver/members")
    def weaver_members(
        caller: Caller = Depends(current_caller), conn: psycopg.Connection = Depends(get_conn)
    ) -> dict:
        require_weaver(caller)
        rows = conn.execute(
            "select m.id, m.display_name from weaver_assignments a join members m on m.id = a.member_id "
            "where a.weaver_id = %s order by m.display_name, m.id",
            (caller.id,),
        ).fetchall()
        return {"members": [{"id": str(i), "display_name": n} for i, n in rows]}

    @router.get("/members/{member_id}/overview")
    def overview(
        member_id: UUID,
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
    ) -> dict:
        require_visible(conn, caller, member_id)
        name = conn.execute("select display_name from members where id = %s", (member_id,)).fetchone()[0]
        rows = conn.cursor(row_factory=dict_row).execute(
            "select * from observations where member_id = %s "
            "order by measurement_date desc nulls last, confirmed_at desc, id",
            (member_id,),
        ).fetchall()
        observations = [
            {**observation_json(r), "source_link": source_link(r["document_id"], r["page"])} for r in rows
        ]
        return {
            "member": {"id": str(member_id), "display_name": name},
            **{key: None for key in NOT_YET_AVAILABLE},
            "not_yet_available": list(NOT_YET_AVAILABLE),
            "observations": observations,
        }

    @router.get("/members/{member_id}/notes")
    def list_notes(
        member_id: UUID,
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
    ) -> dict:
        require_visible(conn, caller, member_id)
        rows = conn.cursor(row_factory=dict_row).execute(
            "select n.*, m.display_name as author_name from review_notes n "
            "join members m on m.id = n.author_id where n.member_id = %s "
            "order by n.created_at desc, n.id",
            (member_id,),
        ).fetchall()
        return {"notes": [note_json(r) for r in rows]}

    @router.post("/members/{member_id}/notes", status_code=201)
    def create_note(
        member_id: UUID,
        body: NoteBody,
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
    ) -> dict:
        require_visible(conn, caller, member_id)
        require_weaver(caller)
        note_id = conn.execute(
            "insert into review_notes (member_id, author_id, body) values (%s, %s, %s) returning id",
            (member_id, caller.id, body.body),
        ).fetchone()[0]
        conn.commit()
        return note_json(fetch_note(conn, note_id))

    @router.patch("/notes/{note_id}")
    def edit_note(
        note_id: UUID,
        body: NoteBody,
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
    ) -> dict:
        note = fetch_note(conn, note_id)
        if note is None or not can_access_member(conn, caller.id, caller.role, note["member_id"]):
            raise HTTPException(404, "not found")
        if note["author_id"] != caller.id:
            raise HTTPException(403, "only the author can edit a note")
        conn.execute(
            "update review_notes set body = %s, edited_at = now() where id = %s", (body.body, note_id)
        )
        conn.commit()
        return note_json(fetch_note(conn, note_id))

    @router.post("/members/{member_id}/brief")
    def request_brief(
        member_id: UUID,
        response: Response,
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
        model: ModelClient = Depends(get_model),
        settings=Depends(get_settings),
    ) -> dict:
        require_visible(conn, caller, member_id)
        require_weaver(caller)
        rows = conn.cursor(row_factory=dict_row).execute(
            "select * from observations where member_id = %s "
            "order by measurement_date desc nulls last, confirmed_at desc, id",
            (member_id,),
        ).fetchall()
        conn.commit()
        if not rows:
            return {"available": False, "reason": NO_OBSERVATIONS_REASON}
        if not model.has_credential:
            return {"available": False, "reason": NO_CREDENTIAL_REASON}

        allowed = {str(r["id"]) for r in rows}
        messages = [{"role": "user", "content": _model_input(rows)}]
        cited: list[str] | None = None
        draft: dict[str, Any] = {}
        for _attempt in range(2):  # one regeneration if a citation does not resolve
            try:
                draft = model.structured(
                    system=BRIEF_SYSTEM, messages=messages, schema=BRIEF_SCHEMA, max_tokens=BRIEF_MAX_TOKENS
                )
            except ModelUnavailable:
                return {"available": False, "reason": NO_CREDENTIAL_REASON}
            except (ModelBadResponse, ModelTransientError, ModelAuthError, ModelCreditsError):
                raise HTTPException(502, MODEL_FAILURE) from None
            cited = _valid_citations(draft, allowed)
            if cited is not None:
                break
        if cited is None:
            raise HTTPException(502, CITATION_FAILURE)

        row = conn.cursor(row_factory=dict_row).execute(
            "insert into ai_suggestions (member_id, requested_by, kind, summary, points, "
            "cited_observation_ids, model_id, prompt_version) "
            "values (%s, %s, %s, %s, %s, %s, %s, %s) returning *",
            (member_id, caller.id, BRIEF_KIND, draft["summary"], psycopg.types.json.Jsonb(draft["points"]),
             [UUID(i) for i in cited], settings.model, PROMPT_VERSION),
        ).fetchone()
        conn.commit()
        response.status_code = 201
        return {"available": True, "suggestion": suggestion_json(row)}

    @router.get("/members/{member_id}/briefs")
    def list_briefs(
        member_id: UUID,
        caller: Caller = Depends(current_caller),
        conn: psycopg.Connection = Depends(get_conn),
    ) -> dict:
        require_visible(conn, caller, member_id)
        rows = conn.cursor(row_factory=dict_row).execute(
            "select * from ai_suggestions where member_id = %s and kind = %s "
            "order by created_at desc, id",
            (member_id, BRIEF_KIND),
        ).fetchall()
        return {"briefs": [suggestion_json(r) for r in rows]}

    return router
