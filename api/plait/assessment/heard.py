"""B2 (#7): "Here's what we heard". Candidate preferences from her free text, each quoting it.

Only her own words are sent to the model: never her age, sex, location, name or persona.
A candidate is kept only if its quote is a verbatim substring of one of her free-text answers
(after collapsing whitespace). Candidates become preferences only when she confirms them.
"""
from typing import Any
from uuid import UUID

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from plait.model_client import ModelClient, ModelUnavailable

PROMPT_VERSION = "heard-v1"
KIND = "heard_extraction"
MAX_TOKENS = 4000
STATEMENT_MAX = 200
CATEGORIES = ("schedule_preference", "activity_like", "activity_dislike", "limitation_note",
              "motivation", "support_preference", "other")
FIELDS = ("tell_me_more", "pain_description", "other_goal", "in_your_own_words")

UNAVAILABLE = "We couldn't pull out preferences right now, so your words are saved exactly as you wrote them."
FAILED = "We couldn't read your words this time. They're saved exactly as you wrote them."

SYSTEM = (
    "You read a fitness club member's own free-text answers and list the preferences they state. "
    "Use only what the text says; do not infer anything from who the member might be. "
    "For each preference give a category, a short statement in plain words (at most 200 characters), "
    "the free-text field it came from, and `quote`: the exact words from that field it is based on, "
    "copied character for character. Return an empty list if the text states no preference."
)

SCHEMA = {
    "type": "object",
    "properties": {
        "candidates": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "category": {"type": "string", "enum": list(CATEGORIES)},
                    "statement": {"type": "string"},
                    "quote": {"type": "string"},
                    "field": {"type": "string", "enum": list(FIELDS)},
                },
                "required": ["category", "statement", "quote", "field"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["candidates"],
    "additionalProperties": False,
}


def collapse(text: str) -> str:
    return " ".join(text.split())


def free_text(sub: dict, pain: dict | None) -> dict[str, str]:
    """Her free-text answers by field, as written; empty ones are left out."""
    texts = {
        "tell_me_more": (sub.get("your_week") or {}).get("tell_me_more"),
        "pain_description": pain and pain.get("description"),
        "other_goal": (sub.get("goal_details") or {}).get("other_text") if "other" in (sub.get("goals") or []) else None,
        "in_your_own_words": (sub.get("why") or {}).get("text"),
    }
    return {k: v for k, v in texts.items() if isinstance(v, str) and v.strip()}


def is_valid(candidate: Any, texts: dict[str, str]) -> bool:
    """Well formed, and its quote appears verbatim in one of her answers."""
    if not isinstance(candidate, dict):
        return False
    statement, quote = candidate.get("statement"), candidate.get("quote")
    if candidate.get("category") not in CATEGORIES:
        return False
    if not (isinstance(statement, str) and statement.strip() and len(statement) <= STATEMENT_MAX):
        return False
    if not (isinstance(quote, str) and collapse(quote)):
        return False
    return any(collapse(quote) in collapse(t) for t in texts.values())


def _source_field(quote: str, field: Any, texts: dict[str, str]) -> str:
    if field in texts and collapse(quote) in collapse(texts[field]):
        return field
    return next(f for f, t in texts.items() if collapse(quote) in collapse(t))


def preference_json(row: dict) -> dict:
    return {"id": str(row["id"]), "category": row["key"], "statement": row["value"],
            "quote": row["source_text"], "source_field": row["source_field"], "status": row["status"]}


def extract(conn: psycopg.Connection, model: ModelClient, model_id: str, member_id: UUID,
            response_id: UUID, sub: dict, pain: dict | None) -> dict:
    """One structured model call; store the candidates whose quotes check out."""
    texts = free_text(sub, pain)
    result = {"available": True, "reason": None, "candidates": [], "free_text": texts}
    if not texts:
        return result
    if not model.has_credential:
        return result | {"available": False, "reason": UNAVAILABLE}
    request = {"system": SYSTEM, "messages": [{"role": "user", "content": _model_input(texts)}],
               "schema": SCHEMA, "max_tokens": MAX_TOKENS}
    try:
        draft = model.structured(**request)
    except ModelUnavailable:
        return result | {"available": False, "reason": UNAVAILABLE}
    except Exception:  # bad output, gateway errors or anything else: her submission is already saved
        return result | {"available": False, "reason": FAILED}
    returned = draft.get("candidates") if isinstance(draft, dict) else None
    returned = returned if isinstance(returned, list) else []
    kept = [c for c in returned if is_valid(c, texts)]
    cur = conn.cursor(row_factory=dict_row)
    with conn.transaction():
        suggestion_id = cur.execute(
            "insert into ai_suggestions (member_id, requested_by, kind, summary, points, cited_observation_ids,"
            " model_id, prompt_version, request) values (%s, %s, %s, %s, %s, '{}', %s, %s, %s) returning id",
            (member_id, member_id, KIND, f"{len(kept)} of {len(returned)} candidates kept",
             Jsonb(returned), model_id, PROMPT_VERSION, Jsonb(request)),
        ).fetchone()["id"]
        rows = [
            cur.execute(
                "insert into preferences (member_id, response_id, key, value, status, source, source_text,"
                " suggestion_id, source_field) values (%s, %s, %s, %s, 'candidate', 'heard', %s, %s, %s)"
                " returning *",
                (member_id, response_id, c["category"], Jsonb(c["statement"].strip()), c["quote"],
                 suggestion_id, _source_field(c["quote"], c.get("field"), texts)),
            ).fetchone()
            for c in kept
        ]
    return result | {"candidates": [preference_json(r) for r in rows]}


def _model_input(texts: dict[str, str]) -> str:
    labels = {"tell_me_more": "Tell me more (about her week)", "pain_description": "Pain description",
              "other_goal": "Her own goal (\"something else\")", "in_your_own_words": "In your own words (her why)"}
    return "\n\n".join(f"[{f}] {labels[f]}:\n{t}" for f, t in texts.items())


def listing(conn: psycopg.Connection, member_id: UUID) -> list[dict]:
    """Heard items she hasn't removed: candidates and confirmed, oldest first."""
    rows = conn.cursor(row_factory=dict_row).execute(
        "select * from preferences where member_id = %s and source = 'heard' and status <> 'removed'"
        " order by created_at, id",
        (member_id,),
    ).fetchall()
    return [preference_json(r) for r in rows]


def find(conn: psycopg.Connection, member_id: UUID, pref_id: UUID) -> dict | None:
    return conn.cursor(row_factory=dict_row).execute(
        "select * from preferences where id = %s and member_id = %s and source = 'heard'",
        (pref_id, member_id),
    ).fetchone()


def set_status(conn: psycopg.Connection, pref_id: UUID, status: str, statement: str | None = None) -> dict:
    return preference_json(conn.cursor(row_factory=dict_row).execute(
        "update preferences set status = %s, value = coalesce(%s, value), updated_at = now()"
        " where id = %s returning *",
        (status, Jsonb(statement) if statement is not None else None, pref_id),
    ).fetchone())


def confirmed(conn: psycopg.Connection, member_id: UUID) -> list[dict]:
    """Confirmed heard preferences, kept across resubmissions."""
    rows = conn.cursor(row_factory=dict_row).execute(
        "select * from preferences where member_id = %s and source = 'heard' and status = 'confirmed'"
        " order by created_at, id",
        (member_id,),
    ).fetchall()
    return [preference_json(r) for r in rows]
