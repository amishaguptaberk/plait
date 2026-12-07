"""B2 (#7): suggested focus from the self-reported scores, and her confirmed priorities and focus.

target = min(95, max(score + 12, 85 if one of her goals maps to the strand else 75)).
The two strands with the largest gap (target - score) are suggested; ties break Move, Mend,
Mind, Maintain; a strand with no score is never suggested. Nothing is stored until she confirms.
"""
from uuid import UUID

import psycopg

from .questions import GOALS, STRANDS

SUGGESTED = 2
GOAL_STRAND = {g["id"]: g["strand"] for g in GOALS}
GOAL_LABEL = {g["id"]: g["label"] for g in GOALS}


def target(score: int, has_goal: bool) -> int:
    return min(95, max(score + 12, 85 if has_goal else 75))


def suggest(strand_scores: dict, goals: list[str]) -> list[dict]:
    """The two strands with the largest gap below target, each with its reason."""
    reasons = []
    for strand in STRANDS:
        score = strand_scores.get(strand)
        if score is None:
            continue
        linked = next((g for g in goals if GOAL_STRAND.get(g) == strand), None)
        tgt = target(score, linked is not None)
        reasons.append({"strand": strand, "score": score, "target": tgt, "gap": tgt - score,
                        "goal": linked and {"id": linked, "label": GOAL_LABEL[linked]}})
    reasons.sort(key=lambda r: -r["gap"])  # stable: equal gaps keep Move, Mend, Mind, Maintain order
    return reasons[:SUGGESTED]


def check_priorities(order) -> list[dict]:
    if not (isinstance(order, list) and len(order) == len(STRANDS) and sorted(order) == sorted(STRANDS)):
        return [{"field": "priorities", "message": "Order all four strands: move, mend, mind and maint, once each"}]
    return []


def check_focus(strands) -> list[dict]:
    if not (isinstance(strands, list) and 1 <= len(strands) <= len(STRANDS)
            and len(set(strands)) == len(strands) and set(strands) <= set(STRANDS)):
        return [{"field": "focus", "message": "Choose one or more different strands"}]
    return []


def choices(conn: psycopg.Connection, member_id: UUID) -> dict:
    row = conn.execute(
        "select priorities, focus, updated_at from strand_choices where member_id = %s", (member_id,)
    ).fetchone()
    if row is None:
        return {"priorities": None, "focus": None, "updated_at": None}
    return {"priorities": row[0], "focus": row[1], "updated_at": row[2].isoformat()}


def save(conn: psycopg.Connection, member_id: UUID, *, priorities=None, focus=None) -> dict:
    conn.execute(
        "insert into strand_choices (member_id, priorities, focus) values (%s, %s, %s)"
        " on conflict (member_id) do update set priorities = coalesce(excluded.priorities, strand_choices.priorities),"
        " focus = coalesce(excluded.focus, strand_choices.focus), updated_at = now()",
        (member_id, priorities, focus),
    )
    return choices(conn, member_id)
