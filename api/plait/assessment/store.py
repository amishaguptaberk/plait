"""Storing submissions as versions, with their scores and "Your week" preferences."""
import json
from pathlib import Path
from uuid import UUID

import psycopg
from psycopg.types.json import Jsonb

from .questions import QUESTIONS
from .scoring import SELF_REPORT_LABEL, pain_flag, score

KINDS = ("intake", "check_in")
WEEK_KEYS = ("minutes_per_session", "sessions_per_week", "locations", "home_equipment",
             "monthly_budget", "preferred_support", "cycle_tracking", "tell_me_more")
DIANE_FIXTURE = Path(__file__).resolve().parent / "fixtures" / "diane_assessment.json"


def load_diane_fixture() -> dict:
    data = json.loads(DIANE_FIXTURE.read_text())
    return {k: v for k, v in data.items() if not k.startswith("_")}


def submit(conn: psycopg.Connection, member_id: UUID, sub: dict, kind: str,
           seed_source: str | None = None) -> dict:
    """Store a validated submission as the member's next version and compute its scores."""
    answers = {q["id"]: (sub.get("answers") or {}).get(q["id"]) for q in QUESTIONS}
    week = {"home_equipment": [], "cycle_tracking": False, "tell_me_more": None} | (sub.get("your_week") or {})
    pain = pain_flag({"answers": answers, "pain_note": sub.get("pain_note")})
    scores = score(answers)
    with conn.transaction():
        # Lock the member row so concurrent submissions get distinct versions.
        conn.execute("select 1 from members where id = %s for update", (member_id,))
        version = conn.execute(
            "select coalesce(max(version), 0) + 1 from assessment_responses where member_id = %s",
            (member_id,),
        ).fetchone()[0]
        response_id, submitted_at = conn.execute(
            "insert into assessment_responses (member_id, version, kind, answers, goals, goal_details, why,"
            " your_week, pain_level, pain_description, seed_source)"
            " values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) returning id, submitted_at",
            (member_id, version, kind, Jsonb(answers), Jsonb(sub.get("goals") or []),
             Jsonb(sub.get("goal_details") or {}), Jsonb(sub.get("why") or {}), Jsonb(week),
             pain and pain["level"], pain and pain["description"], seed_source),
        ).fetchone()
        st = scores["strands"]
        computed_at = conn.execute(
            "insert into self_reported_scores (member_id, response_id, version, move, mend, mind, maint,"
            " overall, connection, label) values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s) returning computed_at",
            (member_id, response_id, version, st["move"], st["mend"], st["mind"], st["maint"],
             scores["overall"], scores["connection"], SELF_REPORT_LABEL),
        ).fetchone()[0]
        for key in WEEK_KEYS:
            conn.execute(
                "insert into preferences (member_id, response_id, key, value, status, source)"
                " values (%s, %s, %s, %s, 'confirmed', 'assessment')",
                (member_id, response_id, key, Jsonb(week[key])),
            )
    return {
        "response_id": str(response_id),
        "version": version, "kind": kind, "submitted_at": submitted_at.isoformat(),
        "scores": scores | {"version": version, "computed_at": computed_at.isoformat()},
        "pain": pain,
    }


def latest_scores(conn: psycopg.Connection, member_id: UUID) -> dict | None:
    row = conn.execute(
        "select move, mend, mind, maint, overall, connection, source, label, version, computed_at"
        " from self_reported_scores where member_id = %s order by version desc limit 1",
        (member_id,),
    ).fetchone()
    if row is None:
        return None
    move, mend, mind, maint, overall, connection, source, label, version, computed_at = row
    return {"strands": {"move": move, "mend": mend, "mind": mind, "maint": maint}, "overall": overall,
            "connection": connection, "source": source, "label": label, "version": version,
            "computed_at": computed_at.isoformat()}


def latest_response(conn: psycopg.Connection, member_id: UUID) -> dict | None:
    row = conn.execute(
        "select version, kind, answers, goals, goal_details, why, your_week, pain_level, pain_description,"
        " seed_source, submitted_at from assessment_responses where member_id = %s"
        " order by version desc limit 1",
        (member_id,),
    ).fetchone()
    if row is None:
        return None
    (version, kind, answers, goals, goal_details, why, week, pain_level, pain_description,
     seed_source, submitted_at) = row
    return {"version": version, "kind": kind, "answers": answers, "goals": goals,
            "goal_details": goal_details, "why": why, "your_week": week,
            "pain": pain_level and {"level": pain_level, "description": pain_description},
            "seed_source": seed_source, "submitted_at": submitted_at.isoformat(),
            "scores": latest_scores(conn, member_id)}


def history(conn: psycopg.Connection, member_id: UUID) -> list[dict]:
    rows = conn.execute(
        "select version, kind, seed_source, submitted_at from assessment_responses"
        " where member_id = %s order by version",
        (member_id,),
    ).fetchall()
    return [{"version": v, "kind": k, "seed_source": s, "submitted_at": t.isoformat()} for v, k, s, t in rows]


def confirmed_preferences(conn: psycopg.Connection, member_id: UUID) -> list[dict]:
    """Confirmed assessment preferences from the latest submission."""
    rows = conn.execute(
        "select p.key, p.value, p.status, p.source, p.id from preferences p"
        " join assessment_responses r on r.id = p.response_id"
        " where p.member_id = %s and p.status = 'confirmed' and p.source = 'assessment'"
        " and r.version = (select max(version) from assessment_responses where member_id = %s)"
        " order by p.created_at, p.key",
        (member_id, member_id),
    ).fetchall()
    return [{"key": k, "value": v, "status": s, "source": src, "id": str(i)} for k, v, s, src, i in rows]


def seed_diane(conn: psycopg.Connection, diane_id: UUID) -> None:
    """Diane's intake from the persona fixture, once."""
    exists = conn.execute(
        "select 1 from assessment_responses where member_id = %s and seed_source = 'demo_persona'",
        (diane_id,),
    ).fetchone()
    if exists is None:
        submit(conn, diane_id, load_diane_fixture(), "intake", seed_source="demo_persona")
