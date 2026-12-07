"""B4 (#11): storing a week's proposals and her actions on them."""
from datetime import date, timedelta
from uuid import UUID

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from plait import clock
from plait.assessment import focus
from plait.catalog import catalog, eligibility

from plait.model_client import ModelClient

from . import agent, ranker

LIVE = ("proposed", "accepted", "completed", "skipped")  # everything still in her week
SELECT = ("select p.*, (select count(*) from activity_logs l where l.plan_item_id = p.id"
          " and l.kind = 'completed')::int as done from plan_items p")
SHORTFALL_FEW = "Only {n} {things} fit what you told us this week."
SHORTFALL_SESSIONS = "Your {s} sessions a week leave room for {n} {things}."
WEAVER = "Your Weaver will build your first week with you."


def _things(n: int) -> str:
    return "activity" if n == 1 else "activities"


def item_json(row: dict) -> dict:
    """An item as the API returns it. `overdue` and `missed` are computed for display; time never
    changes an item's status."""
    overdue = row["status"] == "accepted" and row["suggested_day"] < clock.today()
    return {
        "id": str(row["id"]), "activity_id": row["activity_id"], "status": row["status"], "where": row["where"],
        "times_per_week": row["times_per_week"], "suggested_day": row["suggested_day"].isoformat(),
        "suggested_time": row["suggested_time"], "availability_label": row["availability_label"],
        "goals": row["goals"], "reason": row["reason"], "cited_inputs": row["cited_inputs"], "method": row["method"],
        "note": row["note"], "week_start": row["week_start"].isoformat(),
        "completed_at": row["completed_at"] and row["completed_at"].isoformat(),
        "day_history": row["day_history"], "done": row.get("done", 0), "target": row["times_per_week"],
        "overdue": overdue, "missed": overdue and row["where"] == "at_plait",
    }


def items(conn: psycopg.Connection, member_id: UUID, start: date, statuses=LIVE) -> list[dict]:
    return conn.cursor(row_factory=dict_row).execute(
        SELECT + " where p.member_id = %s and p.week_start = %s and p.status = any(%s)"
        " order by p.suggested_day, p.created_at, p.id",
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
        "finished": [out(r) for r in rows if r["status"] in ("completed", "skipped")],
        "labels": {"proposed": "Proposed", "accepted": "Commitments", "finished": "Done or skipped"},
    }


def _context(conn, member_id):
    result = eligibility.evaluate(conn, member_id)
    inputs = eligibility.inputs(conn, member_id)
    choice = focus.choices(conn, member_id)
    top = choice["priorities"][0] if choice["priorities"] else None
    return {"result": result, "inputs": inputs, "top": top, "choice": choice}


def insert(conn, member_id: UUID, start: date, p: dict) -> dict:
    return conn.cursor(row_factory=dict_row).execute(
        "insert into plan_items (member_id, week_start, activity_id, status, \"where\", times_per_week,"
        " suggested_day, suggested_time, availability_label, goals, reason, cited_inputs, method)"
        " values (%s, %s, %s, 'proposed', %s, %s, %s, %s, %s, %s, %s, %s, %s) returning *",
        (member_id, start, p["activity_id"], p["where"], p["times_per_week"], p["suggested_day"],
         p["suggested_time"], p["availability_label"], Jsonb(p["goals"]), p["reason"], Jsonb(p["cited_inputs"]),
         p["method"]),
    ).fetchone()


def _fill(conn, member_id: UUID, start: date, ctx: dict) -> tuple[list[dict], int]:
    """Ranker proposals for whatever room the week has left. Returns the new rows and that room."""
    live = items(conn, member_id, start)
    sessions = ranker.sessions(ctx["inputs"])
    n = max(0, min(ranker.TARGET, sessions) - len(live))
    in_week = {r["activity_id"] for r in live}
    pool = [e for e in ctx["result"]["eligible"] if e["activity"]["id"] not in in_week]
    ranked = ranker.rank(pool, ctx["inputs"]["goals"], ctx["top"])
    picks = ranker.pick(ranked, n, {_strand(conn, r["activity_id"]) for r in live},
                        sessions - ranker.counted_times(live))
    taken = {r["suggested_day"] for r in live}
    rows = []
    for e in picks:
        p = ranker.proposal(e, ctx["inputs"], ctx["top"], start, taken)
        taken.add(p["suggested_day"])
        rows.append(insert(conn, member_id, start, p))
    return rows, n


def generate(conn: psycopg.Connection, member_id: UUID, start: date,
             model: ModelClient | None = None, model_id: str | None = None) -> dict:
    """Replace this week's proposed items; accepted items never change.

    With a credential the agent proposes first; the ranker fills whatever it leaves.
    """
    ctx = _context(conn, member_id)
    result = ctx["result"]
    with conn.transaction():
        conn.execute("select 1 from members where id = %s for update", (member_id,))
        conn.execute(
            "update plan_items set status = 'removed', updated_at = now()"
            " where member_id = %s and week_start = %s and status = 'proposed'", (member_id, start))
    if result["status"] != "ok":
        conn.commit()
        message = WEAVER if result["status"] == "weaver_required" else "Finish your assessment first."
        return ({"status": result["status"], "message": message, "shortfall": None, "generation": None}
                | summary(conn, member_id, start))
    accepted = items(conn, member_id, start, ("accepted", "completed", "skipped"))
    ctx["live"] = accepted
    conn.commit()  # nothing stays locked while the model works
    if model is not None and model.has_credential:
        run = agent.run(conn, model, model_id or "unknown", member_id, start, ctx)
        from_agent, fallback = run["created"], run["fallback"]
    else:
        from_agent, fallback = [], "no_credential"
    with conn.transaction():
        from_ranker, room = _fill(conn, member_id, start, ctx)
    method = ("mixed" if from_agent and from_ranker else "agent" if from_agent else "deterministic_ranker")
    generation = {"method": method,
                  "fallback": fallback and {"code": fallback, "message": agent.FALLBACK[fallback]}}
    made = len(from_agent) + len(from_ranker)
    sessions = ranker.sessions(ctx["inputs"])
    shortfall = None
    wanted = ranker.TARGET - len(accepted)
    if made < wanted:
        if len(from_ranker) == room and sessions < ranker.TARGET:  # her sessions were the limit
            shortfall = {"code": "sessions_per_week",
                         "message": SHORTFALL_SESSIONS.format(s=sessions, n=made, things=_things(made))}
        else:
            shortfall = {"code": "few_eligible", "message": SHORTFALL_FEW.format(n=made, things=_things(made))}
    return {"status": "ok", "message": None, "shortfall": shortfall, "generation": generation} | summary(
        conn, member_id, start)


def _strand(conn, activity_id: str) -> str:
    return next(a["strand"] for a in catalog.load(conn) if a["id"] == activity_id)


def find(conn: psycopg.Connection, member_id: UUID, item_id: UUID) -> dict | None:
    return conn.cursor(row_factory=dict_row).execute(
        SELECT + " where p.id = %s and p.member_id = %s", (item_id, member_id)).fetchone()


def update(conn: psycopg.Connection, item_id: UUID, **fields) -> dict:
    sets = ", ".join(f"{k} = %s" for k in fields)
    conn.execute(f"update plan_items set {sets}, updated_at = now() where id = %s", (*fields.values(), item_id))
    return conn.cursor(row_factory=dict_row).execute(SELECT + " where p.id = %s", (item_id,)).fetchone()


def replace(conn: psycopg.Connection, member_id: UUID, row: dict) -> dict:
    """Remove this item and propose the best eligible activity not already in the week."""
    start = row["week_start"]
    ctx = _context(conn, member_id)
    result, inputs, top = ctx["result"], ctx["inputs"], ctx["top"]
    with conn.transaction():
        update(conn, row["id"], status="removed")
        live = items(conn, member_id, start)
        if result["status"] != "ok":
            return {"replacement": None}
        excluded = {r["activity_id"] for r in live} | {row["activity_id"]}
        sessions = ranker.sessions(inputs)
        counted = sessions - ranker.counted_times(live)
        if len(live) >= min(ranker.TARGET, sessions):
            return {"replacement": None}
        pool = [e for e in result["eligible"] if e["activity"]["id"] not in excluded]
        ranked = ranker.rank(pool, inputs["goals"], top)
        picks = ranker.pick(ranked, 1, {_strand(conn, r["activity_id"]) for r in live}, counted)
        if not picks:
            return {"replacement": None}
        p = ranker.proposal(picks[0], inputs, top, start, {r["suggested_day"] for r in live})
        return {"replacement": item_json(insert(conn, member_id, start, p))}
