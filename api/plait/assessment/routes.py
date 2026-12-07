"""B1 (#4) HTTP routes: question set, submission, history, scores and preferences."""
from uuid import UUID

import psycopg
from fastapi import Body, Depends, HTTPException
from fastapi.responses import JSONResponse

from plait.access import can_access_member
from plait.app import Caller, current_caller, get_conn, member_data, not_in_production

from . import store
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
):
    _readable(conn, caller, member_id)
    if caller.id != member_id:
        raise HTTPException(403, "only the member can submit their assessment")
    errors = [] if body.get("kind") in store.KINDS else [{"field": "kind", "message": "Must be intake or check_in"}]
    errors += validate_submission(body)
    if errors:
        return JSONResponse(status_code=422, content={"errors": errors},
                            headers={"X-Plait-Demo-Data": "synthetic"})
    return store.submit(conn, member_id, body, body["kind"])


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
    return {"preferences": store.confirmed_preferences(conn, member_id)}
