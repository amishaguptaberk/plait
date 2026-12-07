"""B1 (#4) HTTP routes: question set, submission, history, scores and preferences."""
from uuid import UUID

import psycopg
from fastapi import Body, Depends, HTTPException
from fastapi.responses import JSONResponse

from plait.access import can_access_member
from plait.app import Caller, current_caller, get_conn, get_model, get_settings, member_data, not_in_production
from plait.model_client import ModelClient

from . import focus, heard, store
from .questions import question_set
from .validation import validate_submission


def _public_question_set() -> dict:
    """The question set without option scores: the frontend never computes a score."""
    qs = question_set()
    questions = [
        {k: v for k, v in q.items() if k not in ("scored", "reverse")}
        | ({"options": [{"id": o["id"], "label": o["label"]} for o in q["options"]]} if "options" in q else {})
        for q in qs["questions"]
    ]
    return qs | {"questions": questions}


def _readable(conn, caller: Caller, member_id: UUID) -> None:
    if not can_access_member(conn, caller.id, caller.role, member_id):
        raise HTTPException(404, "not found")


def _member_only(conn, caller: Caller, member_id: UUID) -> None:
    """Another member gets 404; her assigned Weaver gets 403."""
    _readable(conn, caller, member_id)
    if caller.id != member_id:
        raise HTTPException(403, "only the member can do this")


def _invalid(errors: list[dict]) -> JSONResponse:
    return JSONResponse(status_code=422, content={"errors": errors}, headers={"X-Plait-Demo-Data": "synthetic"})


@member_data.get("/assessment/questions")
def get_questions(caller: Caller = Depends(current_caller)) -> dict:
    return _public_question_set()


@member_data.get("/assessment/sample", dependencies=[Depends(not_in_production)])
def get_sample(caller: Caller = Depends(current_caller)) -> dict:
    """Demo: Diane's persona answers, for "fill sample answers"."""
    return store.load_diane_fixture()


@member_data.post("/members/{member_id}/assessments", status_code=201)
def post_assessment(
    member_id: UUID,
    body: dict = Body(...),
    caller: Caller = Depends(current_caller),
    conn: psycopg.Connection = Depends(get_conn),
    model: ModelClient = Depends(get_model),
    settings=Depends(get_settings),
):
    _member_only(conn, caller, member_id)
    errors = [] if body.get("kind") in store.KINDS else [{"field": "kind", "message": "Must be intake or check_in"}]
    errors += validate_submission(body)
    if errors:
        return _invalid(errors)
    result = store.submit(conn, member_id, body, body["kind"])
    conn.commit()  # the submission stands whatever happens to extraction; no lock is held during the model call
    result["heard"] = heard.extract(conn, model, settings.model, member_id, UUID(result["response_id"]),
                                    body, result["pain"])
    del result["response_id"]
    return result


@member_data.get("/members/{member_id}/assessments")
def get_history(member_id: UUID, caller: Caller = Depends(current_caller),
                conn: psycopg.Connection = Depends(get_conn)) -> dict:
    _readable(conn, caller, member_id)
    return {"versions": store.history(conn, member_id)}


@member_data.get("/members/{member_id}/assessment")
def get_latest(member_id: UUID, caller: Caller = Depends(current_caller),
               conn: psycopg.Connection = Depends(get_conn)):
    _readable(conn, caller, member_id)
    return store.latest_response(conn, member_id)


@member_data.get("/members/{member_id}/scores")
def get_scores(member_id: UUID, caller: Caller = Depends(current_caller),
               conn: psycopg.Connection = Depends(get_conn)):
    _readable(conn, caller, member_id)
    return store.latest_scores(conn, member_id)


@member_data.get("/members/{member_id}/preferences")
def get_preferences(member_id: UUID, caller: Caller = Depends(current_caller),
                    conn: psycopg.Connection = Depends(get_conn)) -> dict:
    _readable(conn, caller, member_id)
    heard_prefs = [{"key": p["category"], "value": p["statement"], "status": p["status"], "source": "heard",
                    "id": p["id"], "quote": p["quote"]} for p in heard.confirmed(conn, member_id)]
    return {"preferences": store.confirmed_preferences(conn, member_id) + heard_prefs}


# --- B2: "Here's what we heard" ----------------------------------------------

def _heard_item(conn, caller: Caller, member_id: UUID, pref_id: UUID) -> dict:
    _member_only(conn, caller, member_id)
    row = heard.find(conn, member_id, pref_id)
    if row is None or row["status"] == "removed":
        raise HTTPException(404, "not found")
    return row


@member_data.get("/members/{member_id}/heard")
def get_heard(member_id: UUID, caller: Caller = Depends(current_caller),
              conn: psycopg.Connection = Depends(get_conn)) -> dict:
    _readable(conn, caller, member_id)
    return {"items": heard.listing(conn, member_id)}


@member_data.post("/members/{member_id}/heard/{pref_id}/confirm")
def confirm_heard(member_id: UUID, pref_id: UUID, caller: Caller = Depends(current_caller),
                  conn: psycopg.Connection = Depends(get_conn)) -> dict:
    _heard_item(conn, caller, member_id, pref_id)
    return heard.set_status(conn, pref_id, "confirmed")


@member_data.patch("/members/{member_id}/heard/{pref_id}")
def edit_heard(member_id: UUID, pref_id: UUID, body: dict = Body(...), caller: Caller = Depends(current_caller),
               conn: psycopg.Connection = Depends(get_conn)):
    _heard_item(conn, caller, member_id, pref_id)
    statement = body.get("statement")
    if not (isinstance(statement, str) and statement.strip() and len(statement.strip()) <= heard.STATEMENT_MAX):
        return _invalid([{"field": "statement", "message": f"Write 1 to {heard.STATEMENT_MAX} characters"}])
    return heard.set_status(conn, pref_id, "confirmed", statement.strip())


@member_data.post("/members/{member_id}/heard/{pref_id}/remove")
def remove_heard(member_id: UUID, pref_id: UUID, caller: Caller = Depends(current_caller),
                 conn: psycopg.Connection = Depends(get_conn)) -> dict:
    _heard_item(conn, caller, member_id, pref_id)
    return heard.set_status(conn, pref_id, "removed")


# --- B2: strand priorities and focus ------------------------------------------

@member_data.get("/members/{member_id}/focus")
def get_focus(member_id: UUID, caller: Caller = Depends(current_caller),
              conn: psycopg.Connection = Depends(get_conn)) -> dict:
    """The suggested focus (never stored) and what she has confirmed."""
    _readable(conn, caller, member_id)
    scores = store.latest_scores(conn, member_id)
    latest = store.latest_response(conn, member_id)
    suggested = focus.suggest(scores["strands"], latest["goals"]) if scores else []
    return {"suggested": suggested, "confirmed": focus.choices(conn, member_id)}


@member_data.put("/members/{member_id}/focus")
def put_focus(member_id: UUID, body: dict = Body(...), caller: Caller = Depends(current_caller),
              conn: psycopg.Connection = Depends(get_conn)):
    _member_only(conn, caller, member_id)
    if errors := focus.check_focus(body.get("focus")):
        return _invalid(errors)
    return focus.save(conn, member_id, focus=body["focus"])


@member_data.put("/members/{member_id}/priorities")
def put_priorities(member_id: UUID, body: dict = Body(...), caller: Caller = Depends(current_caller),
                   conn: psycopg.Connection = Depends(get_conn)):
    _member_only(conn, caller, member_id)
    if errors := focus.check_priorities(body.get("priorities")):
        return _invalid(errors)
    return focus.save(conn, member_id, priorities=body["priorities"])
