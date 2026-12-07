"""B6 (#14): Today, her actions on accepted items, feedback, history and plan completion.

Only her actions change an item's status. A past day makes an item `overdue` (and an At Plait
session `missed`) for display, but it stays `accepted` and never counts as done.
"""
from datetime import date, datetime, time, timedelta, timezone
from uuid import UUID

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from plait import clock
from plait.catalog import catalog

from . import plan

DIFFICULTY = ("too_easy", "about_right", "too_hard")
FIT = ("fit_well", "okay", "did_not_fit")
NOTE_MAX = 500
EMPTY = "Nothing scheduled. Accept an activity on your plan and it will show here."


class Conflict(Exception):
    pass


class Invalid(Exception):
    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.field = field


def _acts(conn) -> dict:
    return {a["id"]: a for a in catalog.load(conn, proposable_only=False)}


def is_habit(acts: dict, row: dict) -> bool:
    return acts[row["activity_id"]]["kind"] == "habit"


def _with_activity(row: dict, acts: dict) -> dict:
    a = acts[row["activity_id"]]
    alt = acts.get(a.get("easier_alternative"))
    return plan.item_json(row) | {
        "activity_name": a["name"], "strand": a["strand"], "kind": a["kind"],
        "instructions": a.get("instructions", []), "duration_minutes": a.get("duration_minutes"),
        "equipment": a.get("equipment", []), "easier_alternative_name": alt and alt["name"],
    }


def _checked_today(conn, item_id) -> bool:
    return conn.execute("select exists(select 1 from activity_logs where plan_item_id = %s and kind = 'completed'"
                        " and day = %s)", (item_id, clock.today())).fetchone()[0]


def today_view(conn: psycopg.Connection, member_id: UUID) -> dict:
    """The earliest accepted session not done or skipped; this week's daily habits are listed apart,
    each with whether it is checked off today."""
    acts = _acts(conn)
    rows = conn.cursor(row_factory=dict_row).execute(
        plan.SELECT + " where p.member_id = %s and p.status = 'accepted' order by p.suggested_day, p.created_at, p.id",
        (member_id,)).fetchall()
    sessions = [r for r in rows if not is_habit(acts, r)]
    start = plan.ranker.week_start(clock.today())
    habits = [_with_activity(r, acts) | {"checked_today": _checked_today(conn, r["id"])}
              for r in rows if is_habit(acts, r) and r["week_start"] == start]
    item = _with_activity(sessions[0], acts) if sessions else None
    return {"item": item, "habits": habits, "message": None if item or habits else EMPTY}


def _log(conn, member_id, item_id, kind, day) -> dict:
    return conn.cursor(row_factory=dict_row).execute(
        "insert into activity_logs (member_id, plan_item_id, kind, day) values (%s, %s, %s, %s)"
        " on conflict do nothing returning *", (member_id, item_id, kind, day)).fetchone()


def _need_accepted(row: dict, action: str) -> None:
    if row["status"] != "accepted":
        raise Conflict(f"only an accepted item can be {action}; this one is {row['status']}")


def complete(conn: psycopg.Connection, member_id: UUID, row: dict, day_value) -> dict:
    """Log a completion. A habit is checked off once per day (a second check that day counts once);
    the item becomes `completed` when its times per week are all done."""
    _need_accepted(row, "completed")
    acts = _acts(conn)
    today = clock.today()
    day = today
    if day_value is not None:
        try:
            day = date.fromisoformat(day_value)
        except (TypeError, ValueError):
            raise Invalid("day", "Use a date like 2026-12-07")
        if not row["week_start"] <= day <= row["week_start"] + timedelta(days=6):
            raise Invalid("day", "Choose a day in this item's week")
        if day > today:
            raise Invalid("day", "You can't check off a day that hasn't happened yet")
    with conn.transaction():
        logged = _log(conn, member_id, row["id"], "completed", day)
        if logged is None and not is_habit(acts, row):
            raise Conflict("this is already done for that day")
        fresh = plan.find(conn, member_id, row["id"])
        if fresh["done"] >= fresh["times_per_week"]:
            fresh = plan.update(conn, row["id"], status="completed", completed_at=datetime.now(timezone.utc))
    return _with_activity(fresh, acts)


def skip(conn: psycopg.Connection, member_id: UUID, row: dict) -> dict:
    _need_accepted(row, "skipped")
    with conn.transaction():
        _log(conn, member_id, row["id"], "skipped", clock.today())
        fresh = plan.update(conn, row["id"], status="skipped")
    return _with_activity(fresh, _acts(conn))


def reschedule(conn: psycopg.Connection, member_id: UUID, row: dict, day_value) -> dict:
    """Move to a day in the current or next week; the previous day is kept in its history."""
    _need_accepted(row, "rescheduled")
    try:
        day = date.fromisoformat(day_value)
    except (TypeError, ValueError):
        raise Invalid("day", "Use a date like 2026-12-07")
    this_week = plan.ranker.week_start(clock.today())
    if not this_week <= day <= this_week + timedelta(days=13):
        raise Invalid("day", "Choose a day this week or next week")
    history = list(row["day_history"]) + [{"day": row["suggested_day"].isoformat(),
                                           "changed_at": datetime.now(timezone.utc).isoformat()}]
    fields = {"suggested_day": day, "week_start": plan.ranker.week_start(day), "day_history": Jsonb(history)}
    with conn.transaction():
        fresh = plan.update(conn, row["id"], **fields)
    return _with_activity(fresh, _acts(conn))


def swap(conn: psycopg.Connection, member_id: UUID, row: dict) -> dict:
    """Remove the accepted item and propose another eligible activity. Nothing is accepted for her."""
    _need_accepted(row, "swapped")
    return {"removed": str(row["id"]), **plan.replace(conn, member_id, row)}


def feedback(conn: psycopg.Connection, member_id: UUID, row: dict, body: dict) -> dict:
    """One feedback per completion: it goes on her latest completion of this item without feedback."""
    extra = set(body) - {"difficulty", "fit", "note"}
    if extra:
        raise Invalid(sorted(extra)[0], "Only difficulty, fit and note can be given")
    if body.get("difficulty") not in DIFFICULTY:
        raise Invalid("difficulty", "Choose too easy, about right or too hard")
    if body.get("fit") not in FIT:
        raise Invalid("fit", "Choose fit well, okay or did not fit")
    note = body.get("note")
    if note is not None and not (isinstance(note, str) and len(note) <= NOTE_MAX):
        raise Invalid("note", f"Write at most {NOTE_MAX} characters")
    log = conn.execute(
        "select l.id, f.id from activity_logs l left join activity_feedback f on f.log_id = l.id"
        " where l.plan_item_id = %s and l.kind = 'completed' order by l.logged_at desc limit 1",
        (row["id"],)).fetchone()
    if log is None:
        raise Conflict("feedback comes after you complete the activity")
    if log[1] is not None:
        raise Conflict("you already gave feedback on this completion")
    with conn.transaction():
        saved = conn.cursor(row_factory=dict_row).execute(
            "insert into activity_feedback (log_id, member_id, difficulty, fit, note) values (%s, %s, %s, %s, %s)"
            " returning *", (log[0], member_id, body["difficulty"], body["fit"], (note or "").strip() or None)
        ).fetchone()
    return _feedback_json(saved)


def _feedback_json(f: dict | None) -> dict | None:
    if not f or f.get("id") is None:
        return None
    return {"id": str(f["id"]), "difficulty": f["difficulty"], "fit": f["fit"], "note": f["note"],
            "created_at": f["created_at"].isoformat()}


def history(conn: psycopg.Connection, member_id: UUID, limit: int = 50) -> list[dict]:
    """Completed and skipped logs, newest first, each with its feedback."""
    acts = _acts(conn)
    rows = conn.cursor(row_factory=dict_row).execute(
        "select l.*, p.activity_id, f.id as fid, f.difficulty, f.fit, f.note, f.created_at as fat"
        " from activity_logs l join plan_items p on p.id = l.plan_item_id"
        " left join activity_feedback f on f.log_id = l.id"
        " where l.member_id = %s order by l.logged_at desc, l.id limit %s", (member_id, limit)).fetchall()
    return [{"id": str(r["id"]), "plan_item_id": str(r["plan_item_id"]), "activity_id": r["activity_id"],
             "activity_name": acts[r["activity_id"]]["name"], "strand": acts[r["activity_id"]]["strand"],
             "kind": r["kind"], "day": r["day"].isoformat(), "logged_at": r["logged_at"].isoformat(),
             "feedback": _feedback_json({"id": r["fid"], "difficulty": r["difficulty"], "fit": r["fit"],
                                         "note": r["note"], "created_at": r["fat"]})} for r in rows]


def completion(rows: list[dict], acts: dict) -> dict:
    """Plan completion: each committed item's min(done, target) / target, averaged, as a percent.
    Never a health score; it never touches the self-reported score."""
    committed = [r for r in rows if r["status"] in ("accepted", "completed", "skipped")]
    parts = [(acts[r["activity_id"]]["strand"], min(r["done"], r["times_per_week"]) / r["times_per_week"])
             for r in committed]
    by_strand: dict[str, list[float]] = {}
    for strand, value in parts:
        by_strand.setdefault(strand, []).append(value)

    def pct(values):
        return round(100 * sum(values) / len(values)) if values else None

    return {"label": "Plan completion", "overall": pct([v for _, v in parts]),
            "by_strand": {s: pct(v) for s, v in by_strand.items()}}


def review(conn: psycopg.Connection, member_id: UUID, start: date) -> dict:
    """The end-of-week review: plan completion, completed and missed sessions, and Weaver notes."""
    acts = _acts(conn)
    rows = plan.items(conn, member_id, start)
    items = [_with_activity(r, acts) for r in rows if r["status"] != "proposed"]
    begin = datetime.combine(start, time.min, tzinfo=timezone.utc)
    notes = conn.cursor(row_factory=dict_row).execute(
        "select n.body, n.created_at, m.display_name from review_notes n join members m on m.id = n.author_id"
        " where n.member_id = %s and n.created_at >= %s and n.created_at < %s order by n.created_at",
        (member_id, begin, begin + timedelta(days=7))).fetchall()
    sessions = [i for i in items if i["kind"] != "habit"]
    return {
        "week_start": start.isoformat(), "week_end": (start + timedelta(days=6)).isoformat(),
        "plan_completion": completion(rows, acts),
        "completed_sessions": [i for i in sessions if i["done"] > 0],
        "missed_sessions": [i for i in sessions if i["missed"]],
        "items": items,
        "weaver_notes": [{"label": "Weaver note", "author": n["display_name"], "body": n["body"],
                          "created_at": n["created_at"].isoformat()} for n in notes],
    }


def recent_feedback(conn: psycopg.Connection, member_id: UUID, limit: int = 10) -> list[dict]:
    rows = conn.cursor(row_factory=dict_row).execute(
        "select p.activity_id, l.day, f.difficulty, f.fit, f.note from activity_feedback f"
        " join activity_logs l on l.id = f.log_id join plan_items p on p.id = l.plan_item_id"
        " where f.member_id = %s order by f.created_at desc limit %s", (member_id, limit)).fetchall()
    return [{"activity_id": r["activity_id"], "day": r["day"].isoformat(), "difficulty": r["difficulty"],
             "fit": r["fit"], "note": r["note"]} for r in rows]
