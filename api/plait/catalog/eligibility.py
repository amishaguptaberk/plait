"""B3 (#8): deterministic eligibility. Which activities fit her confirmed inputs, and why not.

Only confirmed inputs count: her latest "Your week" answers, her confirmed heard dislikes, her
latest pain answer and her add-ons. Observations (labs, scans) play no part.
"""
import re
from uuid import UUID

import psycopg

from plait.assessment import heard, store

from . import catalog

BUDGET_TOP_USD = {"included_only": 0, "under_100": 100, "100_300": 300, "300_plus": None}
RULES = ("duration_exceeds_time", "over_budget", "location_unavailable", "equipment_missing", "disliked",
         "pain_moderate_difficulty")
PASSED = {"duration_exceeds_time": "fits_time", "over_budget": "within_budget",
          "location_unavailable": "location_available", "equipment_missing": "equipment_available",
          "disliked": "not_disliked", "pain_moderate_difficulty": "pain_ok"}


def inputs(conn: psycopg.Connection, member_id: UUID) -> dict | None:
    """Her confirmed inputs, each with the id it can be cited by; None before any assessment."""
    latest = store.latest_response(conn, member_id)
    if latest is None:
        return None
    prefs = {p["key"]: p for p in store.confirmed_preferences(conn, member_id)}
    dislikes = [p for p in heard.confirmed(conn, member_id) if p["category"] == "activity_dislike"]
    return {
        "goals": latest["goals"],
        "preferences": prefs,
        "dislikes": dislikes,
        "pain": (latest["answers"] or {}).get("pain"),
        "add_ons": catalog.add_ons(conn, member_id),
    }


def _value(inp: dict, key: str):
    p = inp["preferences"].get(key)
    return p["value"] if p else None


def _words(text: str) -> str:
    return " " + re.sub(r"[^a-z0-9]+", " ", text.lower()) + " "


def disliked_by(item: dict, dislikes: list[dict]) -> list[dict]:
    """Confirmed dislikes whose words name one of the activity's tags."""
    hits = []
    for d in dislikes:
        said = _words(f"{d['statement']} {d['quote']}")
        if any(_words(tag) in said for tag in item.get("tags", [])):
            hits.append(d)
    return hits


def check(item: dict, inp: dict) -> tuple[list[str], dict]:
    """The rules this activity fails, and its cost for her."""
    failed = []
    habit = item["kind"] == "habit"
    minutes = _value(inp, "minutes_per_session")
    if not habit and minutes is not None and item["duration_minutes"] > minutes:
        failed.append("duration_exceeds_time")
    cost = catalog.member_cost(item["cost"], inp["add_ons"])
    budget = _value(inp, "monthly_budget")
    top = BUDGET_TOP_USD.get(budget) if budget else None
    if item["cost"]["type"] not in ("included", "free") and budget and top is not None and cost["monthly_usd"] > top:
        failed.append("over_budget")
    if not habit and item["location"] not in (_value(inp, "locations") or []):
        failed.append("location_unavailable")
    if item["location"] == "home" and not set(item["equipment"]) <= set(_value(inp, "home_equipment") or []):
        failed.append("equipment_missing")
    if disliked_by(item, inp["dislikes"]):
        failed.append("disliked")
    if inp["pain"] == "moderate" and item["difficulty"] == "hard":
        failed.append("pain_moderate_difficulty")
    return failed, cost


def evaluate(conn: psycopg.Connection, member_id: UUID) -> dict:
    inp = inputs(conn, member_id)
    if inp is None:
        return {"status": "assessment_required", "eligible": [], "excluded": []}
    if inp["pain"] == "significant":
        return {"status": "weaver_required", "eligible": [], "excluded": [],
                "message": "Your Weaver will build your first week with you."}
    eligible, excluded = [], []
    for item in catalog.load(conn, proposable_only=True):
        failed, cost = check(item, inp)
        entry = {"activity": catalog.public(item), "cost": cost}
        if failed:
            excluded.append(entry | {"failed": failed})
        else:
            eligible.append(entry | {"matched": [PASSED[r] for r in RULES]})
    return {"status": "ok", "eligible": eligible, "excluded": excluded}
