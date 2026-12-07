"""Submission validation. Each error names its field so the API can return 422 with it."""
from datetime import date

from .questions import GOALS, QUESTIONS, WHYS, YOUR_WEEK

_QUESTIONS = {q["id"]: q for q in QUESTIONS}
_GOAL_IDS = {g["id"] for g in GOALS}


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _is_date(v):
    if not isinstance(v, str):
        return False
    try:
        date.fromisoformat(v)
        return True
    except ValueError:
        return False


def _has_text(v):
    return isinstance(v, str) and v.strip() != ""


def _check_answers(answers, err):
    for qid, value in (answers or {}).items():
        q = _QUESTIONS.get(qid)
        if q is None:
            err(f"answers.{qid}", "Unknown question")
        elif value is None:
            continue  # unanswered is allowed and stored as null
        elif q["type"] == "scale" and not (_is_int(value) and 1 <= value <= 5):
            err(f"answers.{qid}", "Must be a whole number from 1 to 5")
        elif q["type"] == "choice" and value not in {o["id"] for o in q["options"]}:
            err(f"answers.{qid}", "Not one of the listed options")


def _check_goals(goals, details, err):
    goals = goals if isinstance(goals, list) else []
    if not 2 <= len(goals) <= 4:
        err("goals", "Pick 2 to 4 goals")
    elif len(set(goals)) != len(goals) or not set(goals) <= _GOAL_IDS:
        err("goals", "Goals must be distinct listed options")
    details = details or {}
    if "race" in goals and not (_is_date(details.get("race_date")) or details.get("race_date_unknown") is True):
        err("goal_details.race_date", "Add your race date or choose date unknown")
    if "event" in goals and not _is_date(details.get("event_date")):
        err("goal_details.event_date", "Add your event date")
    if "other" in goals and not _has_text(details.get("other_text")):
        err("goal_details.other_text", "Tell us about your goal")


def _check_why(why, err):
    why = why or {}
    tags = why.get("tags") or []
    if not isinstance(tags, list) or not set(tags) <= set(WHYS):
        err("why.tags", "Not one of the listed options")
    if why.get("text") is not None and not isinstance(why["text"], str):
        err("why.text", "Must be text")


def _check_week(week, err):
    week = week or {}

    def in_range(key):
        r = YOUR_WEEK[key]
        if not (_is_int(week.get(key)) and r["min"] <= week[key] <= r["max"]):
            err(f"your_week.{key}", f"Must be from {r['min']} to {r['max']}")

    def subset(key, nonempty):
        v = week.get(key, [] if not nonempty else None)
        if not isinstance(v, list) or (nonempty and not v) or not set(v) <= set(YOUR_WEEK[key]):
            err(f"your_week.{key}", "Choose from the listed options")

    def one_of(key):
        if week.get(key) not in YOUR_WEEK[key]:
            err(f"your_week.{key}", "Choose one of the listed options")

    in_range("minutes_per_session")
    in_range("sessions_per_week")
    subset("locations", nonempty=True)
    subset("home_equipment", nonempty=False)
    one_of("monthly_budget")
    one_of("preferred_support")
    if not isinstance(week.get("cycle_tracking", False), bool):
        err("your_week.cycle_tracking", "Must be yes or no")
    more = week.get("tell_me_more")
    if more is not None and not (isinstance(more, str) and len(more) <= YOUR_WEEK["tell_me_more"]["max_length"]):
        err("your_week.tell_me_more", "Must be text of at most 2000 characters")


def validate_submission(sub):
    """Return a list of {"field", "message"} errors; empty means valid."""
    errors = []

    def err(field, message):
        errors.append({"field": field, "message": message})

    _check_answers(sub.get("answers"), err)
    _check_goals(sub.get("goals"), sub.get("goal_details"), err)
    _check_why(sub.get("why"), err)
    _check_week(sub.get("your_week"), err)
    return errors
