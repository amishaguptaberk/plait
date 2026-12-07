"""B4 (#11) HTTP routes: generate a week, read it, and act on each plan item."""
from datetime import date, datetime, timezone, timedelta
from uuid import UUID

import psycopg
from fastapi import Body, Depends, HTTPException, Query
from fastapi.responses import JSONResponse

from plait import clock
from plait.access import can_access_member
from plait.app import Caller, current_caller, get_conn, get_model, get_settings, member_data
from plait.catalog import catalog
from plait.model_client import ModelClient

from . import activity, plan, ranker


def _readable(conn, caller: Caller, member_id: UUID) -> None:
    if not can_access_member(conn, caller.id, caller.role, member_id):
        raise HTTPException(404, "not found")


def _member_only(conn, caller: Caller, member_id: UUID) -> None:
    _readable(conn, caller, member_id)
    if caller.id != member_id:
        raise HTTPException(403, "only the member can change her plan")


def _invalid(field: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=422, headers={"X-Plait-Demo-Data": "synthetic"},
                        content={"errors": [{"field": field, "message": message}]})


def _week(value: str | None) -> date:
    """The ISO week (Monday) containing the given date; default this week (UTC)."""
    day = date.fromisoformat(value) if value else clock.today()
    return ranker.week_start(day)


def _parse_week(value):
    try:
        return _week(value), None
    except ValueError:
        return None, _invalid("week", "Use a date like 2026-12-07")


def _day_in_week(value, start: date):
    """Parse a day for this item's week, or return a 422 response."""
    try:
        day = date.fromisoformat(value)
    except (TypeError, ValueError):
        return None, _invalid("day", "Use a date like 2026-12-07")
    if not start <= day <= start + timedelta(days=6):
        return None, _invalid("day", "Choose a day in this week")
    return day, None


def _item(conn, caller: Caller, member_id: UUID, item_id: UUID) -> dict:
    _member_only(conn, caller, member_id)
    row = plan.find(conn, member_id, item_id)
    if row is None:
        raise HTTPException(404, "not found")
    return row


@member_data.get("/members/{member_id}/plan")
def get_plan(member_id: UUID, week: str | None = Query(None), caller: Caller = Depends(current_caller),
             conn: psycopg.Connection = Depends(get_conn)):
    _readable(conn, caller, member_id)
    start, error = _parse_week(week)
    return error or plan.summary(conn, member_id, start)


@member_data.post("/members/{member_id}/plan/generate")
def generate(member_id: UUID, body: dict = Body(default={}), caller: Caller = Depends(current_caller),
             conn: psycopg.Connection = Depends(get_conn), model: ModelClient = Depends(get_model),
             settings=Depends(get_settings)):
    _member_only(conn, caller, member_id)
    start, error = _parse_week((body or {}).get("week"))
    return error or plan.generate(conn, member_id, start, model, settings.model)


@member_data.get("/members/{member_id}/plan-items/{item_id}")
def preview(member_id: UUID, item_id: UUID, caller: Caller = Depends(current_caller),
            conn: psycopg.Connection = Depends(get_conn)) -> dict:
    """The item with the activity's full details, instructions and easier alternative."""
    _readable(conn, caller, member_id)
    row = plan.find(conn, member_id, item_id)
    if row is None:
        raise HTTPException(404, "not found")
    by_id = {a["id"]: a for a in catalog.load(conn)}
    activity = by_id[row["activity_id"]]
    alt = by_id.get(activity.get("easier_alternative"))
    return plan.item_json(row) | {"activity": catalog.public(activity),
                                  "easier_alternative": alt and catalog.public(alt)}


@member_data.post("/members/{member_id}/plan-items/{item_id}/accept")
def accept(member_id: UUID, item_id: UUID, body: dict = Body(default={}), caller: Caller = Depends(current_caller),
           conn: psycopg.Connection = Depends(get_conn)):
    row = _item(conn, caller, member_id, item_id)
    if row["status"] != "proposed":
        raise HTTPException(409, f"only a proposed item can be accepted; this one is {row['status']}")
    fields = {"status": "accepted"}
    if (body or {}).get("day") is not None:
        day, error = _day_in_week(body["day"], row["week_start"])
        if error:
            return error
        fields["suggested_day"] = day
    return plan.item_json(plan.update(conn, item_id, **fields))


@member_data.post("/members/{member_id}/plan-items/{item_id}/replace")
def replace(member_id: UUID, item_id: UUID, caller: Caller = Depends(current_caller),
            conn: psycopg.Connection = Depends(get_conn)) -> dict:
    row = _item(conn, caller, member_id, item_id)
    if row["status"] == "removed":
        raise HTTPException(409, "this item was already removed")
    result = plan.replace(conn, member_id, row)
    return {"removed": str(item_id), **result}


@member_data.patch("/members/{member_id}/plan-items/{item_id}")
def edit(member_id: UUID, item_id: UUID, body: dict = Body(...), caller: Caller = Depends(current_caller),
         conn: psycopg.Connection = Depends(get_conn)):
    row = _item(conn, caller, member_id, item_id)
    if row["status"] == "removed":
        raise HTTPException(409, "this item was removed")
    fields = {}
    if body.get("day") is not None:
        day, error = _day_in_week(body["day"], row["week_start"])
        if error:
            return error
        fields["suggested_day"] = day
    if "note" in body:
        note = body["note"]
        if note is not None and not (isinstance(note, str) and len(note) <= 500):
            return _invalid("note", "Write at most 500 characters")
        fields["note"] = note or None
    if not fields:
        return _invalid("day", "Change the day or add a note")
    return plan.item_json(plan.update(conn, item_id, **fields))


@member_data.post("/members/{member_id}/plan-items/{item_id}/remove")
def remove(member_id: UUID, item_id: UUID, caller: Caller = Depends(current_caller),
           conn: psycopg.Connection = Depends(get_conn)) -> dict:
    row = _item(conn, caller, member_id, item_id)
    return plan.item_json(plan.update(conn, row["id"], status="removed"))


# ---------- B6 (#14): Today, her actions on accepted items, feedback, history and the weekly review ----------
def _run(fn, *args, status_code: int = 200):
    try:
        out = fn(*args)
    except activity.Conflict as exc:
        raise HTTPException(409, str(exc))
    except activity.Invalid as exc:
        return _invalid(exc.field, str(exc))
    return JSONResponse(status_code=status_code, content=out, headers={"X-Plait-Demo-Data": "synthetic"})


@member_data.get("/members/{member_id}/today")
def today(member_id: UUID, caller: Caller = Depends(current_caller), conn: psycopg.Connection = Depends(get_conn)):
    _readable(conn, caller, member_id)
    return activity.today_view(conn, member_id)


@member_data.get("/members/{member_id}/activity-history")
def activity_history(member_id: UUID, caller: Caller = Depends(current_caller),
                     conn: psycopg.Connection = Depends(get_conn)) -> dict:
    _readable(conn, caller, member_id)
    return {"logs": activity.history(conn, member_id)}


@member_data.get("/members/{member_id}/review")
def week_review(member_id: UUID, week: str | None = Query(None), caller: Caller = Depends(current_caller),
                conn: psycopg.Connection = Depends(get_conn)):
    _readable(conn, caller, member_id)
    start, error = _parse_week(week)
    return error or activity.review(conn, member_id, start)


@member_data.post("/members/{member_id}/plan-items/{item_id}/complete")
def complete(member_id: UUID, item_id: UUID, body: dict = Body(default={}), caller: Caller = Depends(current_caller),
             conn: psycopg.Connection = Depends(get_conn)):
    row = _item(conn, caller, member_id, item_id)
    return _run(activity.complete, conn, member_id, row, (body or {}).get("day"))


@member_data.post("/members/{member_id}/plan-items/{item_id}/skip")
def skip(member_id: UUID, item_id: UUID, caller: Caller = Depends(current_caller),
         conn: psycopg.Connection = Depends(get_conn)):
    return _run(activity.skip, conn, member_id, _item(conn, caller, member_id, item_id))


@member_data.post("/members/{member_id}/plan-items/{item_id}/reschedule")
def reschedule(member_id: UUID, item_id: UUID, body: dict = Body(default={}),
               caller: Caller = Depends(current_caller), conn: psycopg.Connection = Depends(get_conn)):
    row = _item(conn, caller, member_id, item_id)
    return _run(activity.reschedule, conn, member_id, row, (body or {}).get("day"))


@member_data.post("/members/{member_id}/plan-items/{item_id}/swap")
def swap(member_id: UUID, item_id: UUID, caller: Caller = Depends(current_caller),
         conn: psycopg.Connection = Depends(get_conn)):
    return _run(activity.swap, conn, member_id, _item(conn, caller, member_id, item_id))


@member_data.post("/members/{member_id}/plan-items/{item_id}/feedback")
def give_feedback(member_id: UUID, item_id: UUID, body: dict = Body(default={}),
                  caller: Caller = Depends(current_caller), conn: psycopg.Connection = Depends(get_conn)):
    row = _item(conn, caller, member_id, item_id)
    return _run(activity.feedback, conn, member_id, row, body or {}, status_code=201)
