"""B4 (#11): the deterministic ranker. Three proposals from her eligible set, each with a reason.

score = 2 x (her goals among the activity's goal tags) + 1 if its strand is her top-priority strand.
Picks come from different strands when possible; ties break by activity id. Suggested days are
different days of the week. Accepted plus proposed items never exceed her sessions per week, and
At Plait and outdoor times-per-week never sum past it (habits don't count toward that sum).
"""
from datetime import date, timedelta

from plait.assessment.questions import GOALS
from plait.catalog.data import CLUB_HOURS, SIMULATED

TARGET = 3
METHOD = "deterministic_ranker"
DAY_KEYS = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")
GOAL_LABEL = {g["id"]: g["label"] for g in GOALS}
STRAND_NAME = {"move": "Move", "mend": "Mend", "mind": "Mind", "maint": "Maintain"}
COUNTED = ("at_plait", "outdoors")


def sessions(inputs: dict) -> int:
    """Her sessions per week (TARGET if she hasn't said)."""
    return (inputs["preferences"].get("sessions_per_week") or {}).get("value") or TARGET


def counted_times(rows: list[dict]) -> int:
    """At Plait and outdoor times per week across plan rows."""
    return sum(r["times_per_week"] for r in rows if r["where"] in COUNTED)


def week_start(day: date) -> date:
    return day - timedelta(days=day.weekday())


def score(activity: dict, goals: list[str], top: str | None) -> tuple[int, list[str]]:
    matched = [g for g in goals if g in activity["goal_tags"]]
    return 2 * len(matched) + (1 if top and activity["strand"] == top else 0), matched


def times_per_week(activity: dict) -> int:
    return 7 if activity["kind"] == "habit" else 1


def rank(eligible: list[dict], goals: list[str], top: str | None) -> list[dict]:
    """Eligible entries in ranking order: highest score first, then activity id."""
    scored = []
    for entry in eligible:
        s, matched = score(entry["activity"], goals, top)
        scored.append({**entry, "score": s, "matched_goals": matched})
    return sorted(scored, key=lambda e: (-e["score"], e["activity"]["id"]))


def pick(ranked: list[dict], n: int, used_strands: set[str], room_for_counted: int) -> list[dict]:
    """Up to n picks, new strands first, keeping At Plait and outdoor sessions within the room left."""
    picks: list[dict] = []
    strands = set(used_strands)

    def fits(e):
        return e["activity"]["where"] not in COUNTED or room_for_counted - sum(
            times_per_week(p["activity"]) for p in picks if p["activity"]["where"] in COUNTED
        ) >= times_per_week(e["activity"])

    for prefer_new_strand in (True, False):
        for e in ranked:
            if len(picks) == n:
                return picks
            if e in picks or not fits(e) or (prefer_new_strand and e["activity"]["strand"] in strands):
                continue
            picks.append(e)
            strands.add(e["activity"]["strand"])
    return picks


def suggest_day_and_time(activity: dict, start: date, taken: set[date]) -> tuple[date, str | None]:
    """The first free day of the week; for At Plait and outdoors, one with a time in club hours."""
    times = (activity.get("availability") or {}).get("times") or {}
    for i, key in enumerate(DAY_KEYS):
        day = start + timedelta(days=i)
        if day in taken:
            continue
        if activity["where"] in COUNTED:
            opens, closes = CLUB_HOURS[key]
            slots = [t for t in times.get(key, []) if opens <= t <= closes]
            if slots:
                return day, slots[0]
            continue
        return day, None
    # Every day is taken: fall back to the first day with a time (or Monday).
    for i, key in enumerate(DAY_KEYS):
        if times.get(key):
            return start + timedelta(days=i), times[key][0]
    return start, None


def reason_and_citations(entry: dict, inputs: dict, top: str | None) -> tuple[str, list[dict]]:
    """A templated reason naming what it matched, and the confirmed inputs it cites."""
    a = entry["activity"]
    prefs = inputs["preferences"]
    cited = [{"type": "goal", "id": g} for g in entry["matched_goals"]]
    parts = []
    if entry["matched_goals"]:
        labels = [GOAL_LABEL[g] for g in entry["matched_goals"]]
        parts.append(f"Serves your goal{'s' if len(labels) > 1 else ''}: {', '.join(labels)}")
    if top and a["strand"] == top:
        parts.append(f"{STRAND_NAME[top]} is your top priority")
        cited.append({"type": "priority", "id": top})

    def cite(key):
        if key in prefs:
            cited.append({"type": "preference", "id": prefs[key]["id"], "key": key})

    if a["kind"] == "habit":
        parts.append("a daily habit you can do anywhere")
    else:
        minutes = prefs.get("minutes_per_session", {}).get("value")
        place = {"at_plait": "at Plait", "outdoors": "outdoors", "on_your_own": "at home"}[a["where"]]
        parts.append(f"fits your {minutes}-minute sessions {place}" if minutes else f"fits your week {place}")
        cite("minutes_per_session")
        cite("locations")
        if a["equipment"]:
            cite("home_equipment")
    if entry["cost"]["monthly_usd"]:
        parts.append("within your budget")
        cite("monthly_budget")
    text = "; ".join(parts)
    return text[0].upper() + text[1:] + ".", cited


def proposal(entry: dict, inputs: dict, top: str | None, start: date, taken: set[date]) -> dict:
    a = entry["activity"]
    day, time = suggest_day_and_time(a, start, taken)
    reason, cited = reason_and_citations(entry, inputs, top)
    return {
        "activity_id": a["id"], "where": a["where"], "times_per_week": times_per_week(a),
        "suggested_day": day, "suggested_time": time, "availability_label": SIMULATED if time else None,
        "goals": entry["matched_goals"], "reason": reason, "cited_inputs": cited, "method": METHOD,
    }
