"""B4 (#11): storing a week's proposals and her actions on them."""
from datetime import date, timedelta
from uuid import UUID

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from plait.assessment import focus
from plait.catalog import catalog, eligibility

from . import ranker

LIVE = ("proposed", "accepted")
SHORTFALL_FEW = "Only {n} {things} fit what you told us this week."
SHORTFALL_SESSIONS = "Your {s} sessions a week leave room for {n} {things}."
WEAVER = "Your Weaver will build your first week with you."


def _things(n: int) -> str:
    return "activity" if n == 1 else "activities"


def item_json(row: dict) -> dict:
    return {
        "id": str(row["id"]), "activity_id": row["activity_id"], "status": row["status"], "where": row["where"],
        "times_per_week": row["times_per_week"], "suggested_day": row["suggested_day"].isoformat(),
        "suggested_time": row["suggested_time"], "availability_label": row["availability_label"],
        "goals": row["goals"], "reason": row["reason"], "cited_inputs": row["cited_inputs"], "method": row["method"],
        "note": row["note"], "week_start": row["week_start"].isoformat(),
    }


def items(conn: psycopg.Connection, member_id: UUID, start: date, statuses=LIVE) -> list[dict]:
    return conn.cursor(row_factory=dict_row).execute(
        "select * from plan_items where member_id = %s and week_start = %s and status = any(%s)"
        " order by suggested_day, created_at, id",
        (member_id, start, list(statuses)),
    ).fetchall()


def summary(conn: psycopg.Connection, member_id: UUID, start: date) -> dict:
    rows = items(conn, member_id, start)
    acts = {a["id"]: a for a in catalog.load(conn)}

    def out(r):
        a = acts[r["activity_id"]]
        return item_json(r) | {"activity_name": a["name"], "strand": a["strand"]}

    return {
        "week_start": start.isoformat(), "week_end": (start + timedelta(days=6)).isoformat(),
        "proposed": [out(r) for r in rows if r["status"] == "proposed"],
        "accepted": [out(r) for r in rows if r["status"] == "accepted"],
        "labels": {"proposed": "Proposed", "accepted": "Commitments"},
    }


def _context(conn, member_id):
    result = eligibility.evaluate(conn, member_id)
    inputs = eligibility.inputs(conn, member_id)
    choice = focus.choices(conn, member_id)
    top = choice["priorities"][0] if choice["priorities"] else None
    return result, inputs, top


def _insert(conn, member_id: UUID, start: date, p: dict) -> dict:
    return conn.cursor(row_factory=dict_row).execute(
        "insert into plan_items (member_id, week_start, activity_id, status, \"where\", times_per_week,"
        " suggested_day, suggested_time, availability_label, goals, reason, cited_inputs, method)"
        " values (%s, %s, %s, 'proposed', %s, %s, %s, %s, %s, %s, %s, %s, %s) returning *",
        (member_id, start, p["activity_id"], p["where"], p["times_per_week"], p["suggested_day"],
         p["suggested_time"], p["availability_label"], Jsonb(p["goals"]), p["reason"], Jsonb(p["cited_inputs"]),
         p["method"]),
    ).fetchone()


def _room(inputs: dict, accepted: list[dict]) -> tuple[int, int, int]:
    sessions = (inputs["preferences"].get("sessions_per_week") or {}).get("value") or ranker.TARGET
    n = max(0, min(ranker.TARGET, sessions) - len(accepted))
    counted = sessions - sum(r["times_per_week"] for r in accepted if r["where"] in ranker.COUNTED)
    return sessions, n, counted


def generate(conn: psycopg.Connection, member_id: UUID, start: date) -> dict:
    """Replace this week's proposed items; accepted items never change."""
    result, inputs, top = _context(conn, member_id)
    with conn.transaction():
        conn.execute("select 1 from members where id = %s for update", (member_id,))
        conn.execute(
            "update plan_items set status = 'removed', updated_at = now()"
            " where member_id = %s and week_start = %s and status = 'proposed'", (member_id, start))
        if result["status"] != "ok":
            message = WEAVER if result["status"] == "weaver_required" else "Finish your assessment first."
            return {"status": result["status"], "message": message, "shortfall": None} | summary(conn, member_id, start)
        accepted = items(conn, member_id, start, ("accepted",))
        sessions, n, counted = _room(inputs, accepted)
        in_week = {r["activity_id"] for r in accepted}
        pool = [e for e in result["eligible"] if e["activity"]["id"] not in in_week]
        ranked = ranker.rank(pool, inputs["goals"], top)
        picks = ranker.pick(ranked, n, {_strand(conn, r["activity_id"]) for r in accepted}, counted)
        taken = {r["suggested_day"] for r in accepted}
        for e in picks:
            p = ranker.proposal(e, inputs, top, start, taken)
            taken.add(p["suggested_day"])
            _insert(conn, member_id, start, p)
    shortfall = None
    wanted = ranker.TARGET - len(accepted)
    if len(picks) < wanted:
        if len(picks) == n:  # her sessions per week were the limit, not the eligible set
            shortfall = {"code": "sessions_per_week",
                         "message": SHORTFALL_SESSIONS.format(s=sessions, n=len(picks), things=_things(len(picks)))}
        else:
            shortfall = {"code": "few_eligible", "message": SHORTFALL_FEW.format(n=len(picks), things=_things(len(picks)))}
    return {"status": "ok", "message": None, "shortfall": shortfall} | summary(conn, member_id, start)


def _strand(conn, activity_id: str) -> str:
    return next(a["strand"] for a in catalog.load(conn) if a["id"] == activity_id)


def find(conn: psycopg.Connection, member_id: UUID, item_id: UUID) -> dict | None:
    return conn.cursor(row_factory=dict_row).execute(
        "select * from plan_items where id = %s and member_id = %s", (item_id, member_id)).fetchone()


def update(conn: psycopg.Connection, item_id: UUID, **fields) -> dict:
    sets = ", ".join(f"{k} = %s" for k in fields)
    return conn.cursor(row_factory=dict_row).execute(
        f"update plan_items set {sets}, updated_at = now() where id = %s returning *",
        (*fields.values(), item_id)).fetchone()


def replace(conn: psycopg.Connection, member_id: UUID, row: dict) -> dict:
    """Remove this item and propose the best eligible activity not already in the week."""
    start = row["week_start"]
    result, inputs, top = _context(conn, member_id)
    with conn.transaction():
        update(conn, row["id"], status="removed")
        live = items(conn, member_id, start)
        if result["status"] != "ok":
            return {"replacement": None}
        excluded = {r["activity_id"] for r in live} | {row["activity_id"]}
        sessions = (inputs["preferences"].get("sessions_per_week") or {}).get("value") or ranker.TARGET
        counted = sessions - sum(r["times_per_week"] for r in live if r["where"] in ranker.COUNTED)
        if len(live) >= min(ranker.TARGET, sessions):
            return {"replacement": None}
        pool = [e for e in result["eligible"] if e["activity"]["id"] not in excluded]
        ranked = ranker.rank(pool, inputs["goals"], top)
        picks = ranker.pick(ranked, 1, {_strand(conn, r["activity_id"]) for r in live}, counted)
        if not picks:
            return {"replacement": None}
        p = ranker.proposal(picks[0], inputs, top, start, {r["suggested_day"] for r in live})
        return {"replacement": item_json(_insert(conn, member_id, start, p))}
