"""Deterministic, self-reported scoring. No objective-data blend, no default for unanswered strands."""
from decimal import ROUND_HALF_UP, Decimal

from .questions import QUESTIONS, STRANDS

SELF_REPORT_LABEL = "Self-reported starting score"
_QUESTIONS = {q["id"]: q for q in QUESTIONS}


def _round_half_up(x):
    return int(Decimal(str(x)).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def _mean(values):
    return _round_half_up(sum(values) / len(values)) if values else None


def item_score(qid, answer):
    """0–100 for one answer, or None if unanswered or never scored (pain)."""
    q = _QUESTIONS[qid]
    if answer is None or q.get("scored") is False:
        return None
    if q["type"] == "scale":
        value = (answer - 1) * 25
        return 100 - value if q.get("reverse") else value
    return next(o["score"] for o in q["options"] if o["id"] == answer)


def score(answers):
    """Strand scores, overall and connection from validated answers."""
    per_strand = {s: [] for s in STRANDS}
    for qid, answer in answers.items():
        value = item_score(qid, answer)
        if value is not None:
            per_strand[_QUESTIONS[qid]["strand"]].append(value)
    strands = {s: _mean(v) for s, v in per_strand.items()}
    overall = None if None in strands.values() else _mean(list(strands.values()))
    social = answers.get("social")
    return {
        "strands": strands,
        "overall": overall,
        "connection": None if social is None else (social - 1) * 25,
        "source": "self_report",
        "label": SELF_REPORT_LABEL,
    }


def pain_flag(sub):
    """Pain level and description for the matcher and the Weaver; None when there is no pain."""
    level = (sub.get("answers") or {}).get("pain")
    if level in (None, "no"):
        return None
    return {"level": level, "description": sub.get("pain_note")}
