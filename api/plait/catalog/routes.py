"""B3 (#8) HTTP routes: the catalog, a member's add-ons and her eligibility."""
from uuid import UUID

import psycopg
from fastapi import Body, Depends, HTTPException
from fastapi.responses import JSONResponse

from plait.access import can_access_member
from plait.app import Caller, current_caller, get_conn, member_data

from . import catalog, eligibility


def _readable(conn, caller: Caller, member_id: UUID) -> None:
    if not can_access_member(conn, caller.id, caller.role, member_id):
        raise HTTPException(404, "not found")


@member_data.get("/catalog")
def get_catalog(caller: Caller = Depends(current_caller), conn: psycopg.Connection = Depends(get_conn)) -> dict:
    """Every activity, including clinical services marked proposable = false (information only)."""
    return {"activities": [catalog.public(i) for i in catalog.load(conn)]}


@member_data.get("/catalog/{activity_id}")
def get_activity(activity_id: str, caller: Caller = Depends(current_caller),
                 conn: psycopg.Connection = Depends(get_conn)) -> dict:
    item = next((i for i in catalog.load(conn) if i["id"] == activity_id), None)
    if item is None:
        raise HTTPException(404, "not found")
    return catalog.public(item)


@member_data.get("/members/{member_id}/eligibility")
def get_eligibility(member_id: UUID, caller: Caller = Depends(current_caller),
                    conn: psycopg.Connection = Depends(get_conn)) -> dict:
    _readable(conn, caller, member_id)
    return eligibility.evaluate(conn, member_id)


@member_data.get("/members/{member_id}/add-ons")
def get_add_ons(member_id: UUID, caller: Caller = Depends(current_caller),
                conn: psycopg.Connection = Depends(get_conn)) -> dict:
    _readable(conn, caller, member_id)
    return {"add_ons": catalog.add_ons(conn, member_id), "available": list(catalog.ADD_ONS)}


@member_data.put("/members/{member_id}/add-ons")
def put_add_ons(member_id: UUID, body: dict = Body(...), caller: Caller = Depends(current_caller),
                conn: psycopg.Connection = Depends(get_conn)):
    _readable(conn, caller, member_id)
    if caller.id != member_id:
        raise HTTPException(403, "only the member can change her add-ons")
    values = body.get("add_ons")
    if not (isinstance(values, list) and set(values) <= set(catalog.ADD_ONS)):
        return JSONResponse(status_code=422, headers={"X-Plait-Demo-Data": "synthetic"},
                            content={"errors": [{"field": "add_ons", "message": "Not one of the available add-ons"}]})
    return {"add_ons": catalog.set_add_ons(conn, member_id, values), "available": list(catalog.ADD_ONS)}
