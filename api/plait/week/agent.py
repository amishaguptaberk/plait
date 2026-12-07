"""B5 (#13): the constrained recommendation agent.

One tool-using loop. The agent can read only her confirmed preferences, her eligible activities,
her recent feedback and her current plan, and it can only create proposals. The server checks every
proposal; a rejected call creates nothing and its reason goes back to the agent as a tool error.
"""
import json
from datetime import date, timedelta
from typing import Any
from uuid import UUID

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from plait.catalog.data import CLUB_HOURS, SIMULATED
from plait.model_client import ModelClient

from . import ranker

PROMPT_VERSION = "plan-agent-v1"
KIND = "plan_agent"
MAX_TURNS = 8
MAX_TOKENS = 4096
REASON_MAX = 280
ARGS = {"activity_id", "suggested_day", "reason", "cited_inputs"}

FALLBACK = {
    "no_credential": "AI suggestions aren't set up here, so these are rule-based picks.",
    "refusal": "The AI declined to plan this week, so these are rule-based picks.",
    "api_error": "The AI service didn't respond, so these are rule-based picks.",
    "invalid_response": "The AI's answer couldn't be used, so these are rule-based picks.",
    "turn_limit": "The AI ran out of turns before finishing, so the rest are rule-based picks.",
    "agent_shortfall": "The AI suggested fewer activities than your week has room for; the rest are rule-based picks.",
}

SYSTEM = """You plan one week of activities for a member of PLAIT, a wellness club.
Use only what the tools return. Read her preferences, her eligible activities, her recent feedback and
her current plan, then call propose_plan_item once for each activity you suggest, up to the number of
proposals left. Every proposal must be an eligible activity not already in her week, on a day inside
the week, with a short reason (at most 280 characters) that a member can read, and cited_inputs that
name the goals, priority or preference ids the reason relies on, exactly as the tools gave them.
Prefer activities from different strands and spread them across different days. You cannot accept,
book or change anything: she decides. If a call is rejected, read the error and try something else."""

TOOLS = [
    {"name": "get_member_preferences",
     "description": "Her confirmed goals, strand priorities, assessment preferences (with ids) and confirmed "
                    "things she told us in her own words.",
     "input_schema": {"type": "object", "properties": {}, "additionalProperties": False}},
    {"name": "get_eligible_activities",
     "description": "The activities she is eligible for this week, after her time, place, equipment, budget, "
                    "dislike and pain rules. Only these can be proposed.",
     "input_schema": {"type": "object", "properties": {}, "additionalProperties": False}},
    {"name": "get_recent_feedback",
     "description": "How hard her recent activities felt and whether they fit her day, newest first.",
     "input_schema": {"type": "object", "properties": {}, "additionalProperties": False}},
    {"name": "get_current_plan",
     "description": "This week's dates, the items already in it, her sessions per week and how many "
                    "proposals are left.",
     "input_schema": {"type": "object", "properties": {}, "additionalProperties": False}},
    {"name": "propose_plan_item",
     "description": "Propose one activity for her week. It is created as a proposal she can accept, "
                    "replace or remove.",
     "input_schema": {
         "type": "object",
         "properties": {
             "activity_id": {"type": "string", "description": "An id from get_eligible_activities."},
             "suggested_day": {"type": "string", "description": "A date inside the week, YYYY-MM-DD."},
             "reason": {"type": "string", "description": "Why this fits her, at most 280 characters."},
             "cited_inputs": {
                 "type": "array", "minItems": 1,
                 "items": {"type": "object",
                           "properties": {"type": {"type": "string", "enum": ["goal", "priority", "preference"]},
                                          "id": {"type": "string"}},
                           "required": ["type", "id"], "additionalProperties": False}},
         },
         "required": ["activity_id", "suggested_day", "reason", "cited_inputs"],
         "additionalProperties": False,
     }},
]


class Rejected(Exception):
    pass


def _block(b: Any) -> dict:
    """An assistant content block as a message dict (keeps thinking signatures from the real SDK)."""
    if hasattr(b, "model_dump"):
        return b.model_dump(exclude_none=True)
    if b.type == "tool_use":
        return {"type": "tool_use", "id": b.id, "name": b.name, "input": b.input}
    return {"type": b.type, "text": getattr(b, "text", "")}


class Run:
    """One agent run for one member and week. `ctx` holds what generation already worked out."""

    def __init__(self, conn: psycopg.Connection, member_id: UUID, start: date, ctx: dict):
        self.conn, self.member_id, self.start = conn, member_id, start
        self.result, self.inputs, self.top, self.choice = ctx["result"], ctx["inputs"], ctx["top"], ctx["choice"]
        self.eligible = {e["activity"]["id"]: e for e in self.result["eligible"]}
        self.sessions = ranker.sessions(self.inputs)
        self.created: list[dict] = []
        self.calls: list[dict] = []

    # ---- read tools ----
    def get_member_preferences(self) -> dict:
        return {
            "goals": [{"id": g, "label": ranker.GOAL_LABEL.get(g, g)} for g in self.inputs["goals"]],
            "priorities": self.choice["priorities"], "focus": self.choice["focus"],
            "preferences": [{"id": p["id"], "key": k, "value": p["value"]}
                            for k, p in self.inputs["preferences"].items()],
            "in_her_own_words": [{"id": d["id"], "category": d["category"], "statement": d["statement"]}
                                 for d in self.inputs["dislikes"]],
        }

    def get_eligible_activities(self) -> dict:
        out = []
        for e in self.result["eligible"]:
            a = e["activity"]
            out.append({"id": a["id"], "name": a["name"], "strand": a["strand"], "kind": a["kind"],
                        "where": a["where"], "duration_minutes": a.get("duration_minutes"),
                        "difficulty": a.get("difficulty"), "goal_tags": a.get("goal_tags", []),
                        "days_offered": [d for d, t in ((a.get("availability") or {}).get("times") or {}).items() if t],
                        "monthly_cost_usd": e["cost"]["monthly_usd"]})
        return {"activities": out}

    def get_recent_feedback(self) -> dict:
        return {"feedback": recent_feedback(self.conn, self.member_id)}

    def get_current_plan(self) -> dict:
        from plait.week import plan
        live = plan.items(self.conn, self.member_id, self.start)
        return {"week_start": self.start.isoformat(), "week_end": (self.start + timedelta(days=6)).isoformat(),
                "sessions_per_week": self.sessions,
                "items": [{"activity_id": r["activity_id"], "status": r["status"],
                           "day": r["suggested_day"].isoformat()} for r in live],
                "proposals_left": max(0, min(ranker.TARGET, self.sessions) - len(live))}

    # ---- the one write tool ----
    def _resolve(self, cited: list) -> None:
        goals = set(self.inputs["goals"])
        priority = set((self.choice["priorities"] or [])[:1])
        prefs = {p["id"] for p in self.inputs["preferences"].values()} | {d["id"] for d in self.inputs["dislikes"]}
        for c in cited:
            known = {"goal": goals, "priority": priority, "preference": prefs}.get(c["type"], set())
            if c["id"] not in known:
                raise Rejected(f"cited input {c['type']} {c['id']} is not in her confirmed data")

    def propose_plan_item(self, args: dict) -> dict:
        from plait.week import plan
        extra = set(args) - ARGS
        if extra:
            raise Rejected(f"unexpected field(s): {', '.join(sorted(extra))}; only {', '.join(sorted(ARGS))} are allowed")
        missing = ARGS - set(args)
        if missing:
            raise Rejected(f"missing field(s): {', '.join(sorted(missing))}")
        activity_id, reason, cited = args["activity_id"], args["reason"], args["cited_inputs"]
        if not isinstance(activity_id, str) or activity_id not in self.eligible:
            raise Rejected(f"{activity_id} is not in her eligible activities")
        live = plan.items(self.conn, self.member_id, self.start)
        if activity_id in {r["activity_id"] for r in live}:
            raise Rejected(f"{activity_id} is already in her week")
        try:
            day = date.fromisoformat(args["suggested_day"])
        except (TypeError, ValueError):
            raise Rejected("suggested_day must be a date like 2026-12-08")
        if not self.start <= day <= self.start + timedelta(days=6):
            raise Rejected(f"{day} is outside this week ({self.start} to {self.start + timedelta(days=6)})")
        if not isinstance(reason, str) or not reason.strip():
            raise Rejected("the reason is empty")
        if len(reason) > REASON_MAX:
            raise Rejected(f"the reason is longer than {REASON_MAX} characters")
        if not isinstance(cited, list) or not cited:
            raise Rejected("cite at least one of her confirmed inputs")
        if not all(isinstance(c, dict) and set(c) == {"type", "id"} and all(isinstance(v, str) for v in c.values())
                   for c in cited):
            raise Rejected("each cited input must be {type, id}")
        self._resolve(cited)
        entry = self.eligible[activity_id]
        a = entry["activity"]
        tpw = ranker.times_per_week(a)
        if len(live) >= self.sessions:
            raise Rejected(f"that would exceed her sessions per week ({self.sessions})")
        if len(live) >= ranker.TARGET:
            raise Rejected(f"her week already has {ranker.TARGET} items")
        if a["where"] in ranker.COUNTED and ranker.counted_times(live) + tpw > self.sessions:
            raise Rejected(f"that would exceed her sessions per week ({self.sessions})")
        time = None
        if a["where"] in ranker.COUNTED:
            key = ranker.DAY_KEYS[day.weekday()]
            opens, closes = CLUB_HOURS[key]
            slots = [t for t in ((a.get("availability") or {}).get("times") or {}).get(key, []) if opens <= t <= closes]
            if not slots:
                raise Rejected(f"{activity_id} has no time on {day.strftime('%A')}")
            time = slots[0]
        p = {"activity_id": activity_id, "where": a["where"], "times_per_week": tpw, "suggested_day": day,
             "suggested_time": time, "availability_label": SIMULATED if time else None,
             "goals": [g for g in self.inputs["goals"] if g in a.get("goal_tags", [])],
             "reason": reason.strip(), "cited_inputs": cited, "method": "agent"}
        with self.conn.transaction():
            row = plan.insert(self.conn, self.member_id, self.start, p)
        self.created.append(row)
        return {"created": True, "item_id": str(row["id"]), "status": "proposed"}

    def dispatch(self, name: str, args: Any) -> dict:
        if name == "propose_plan_item":
            if not isinstance(args, dict):
                raise Rejected("arguments must be an object")
            return self.propose_plan_item(args)
        if name in {t["name"] for t in TOOLS}:
            return getattr(self, name)()
        raise Rejected(f"unknown tool {name}")


def recent_feedback(conn: psycopg.Connection, member_id: UUID) -> list[dict]:
    """Her recent feedback on completed activities, newest first (recorded by B6)."""
    from plait.week import activity
    return activity.recent_feedback(conn, member_id)


def run(conn: psycopg.Connection, model: ModelClient, model_id: str, member_id: UUID, start: date,
        ctx: dict) -> dict:
    """Run the loop; returns the created rows and why it fell short (None when it didn't)."""
    agent = Run(conn, member_id, start, ctx)
    wanted = max(0, min(ranker.TARGET, agent.sessions) - len(ctx["live"]))
    messages: list[dict] = [{"role": "user", "content":
                             f"Plan her week of {start.isoformat()}. There is room for {wanted} proposals."}]
    fallback = None
    turns = 0
    while True:
        if len(agent.created) >= wanted:
            break
        if turns == MAX_TURNS:
            fallback = "turn_limit"
            break
        turns += 1
        try:
            response = model.tool_turn(system=SYSTEM, messages=list(messages), tools=TOOLS, max_tokens=MAX_TOKENS)
        except Exception:  # any API or client failure: the ranker takes over
            fallback = "api_error"
            break
        stop = getattr(response, "stop_reason", None)
        if stop == "refusal":
            fallback = "refusal"
            break
        uses = [b for b in getattr(response, "content", None) or [] if getattr(b, "type", None) == "tool_use"]
        if stop not in ("tool_use", "end_turn") or (stop == "tool_use" and not uses):
            fallback = "invalid_response"
            break
        if not uses:  # the model ended its turn
            break
        results = []
        for b in uses:
            record = {"name": b.name, "accepted": True, "rejection": None,
                      "cited_inputs": (b.input or {}).get("cited_inputs") if isinstance(b.input, dict) else None}
            try:
                output, error = agent.dispatch(b.name, b.input), False
            except Rejected as exc:
                record.update(accepted=False, rejection=str(exc))
                output, error = {"error": str(exc)}, True
            if b.name != "propose_plan_item":
                record.pop("cited_inputs")
            agent.calls.append(record)
            result = {"type": "tool_result", "tool_use_id": b.id, "content": json.dumps(output, default=str)}
            if error:
                result["is_error"] = True
            results.append(result)
        messages += [{"role": "assistant", "content": [_block(b) for b in response.content]},
                     {"role": "user", "content": results}]
    if fallback is None and len(agent.created) < wanted:
        fallback = "agent_shortfall"
    with conn.transaction():
        suggestion_id = conn.cursor(row_factory=dict_row).execute(
            "insert into ai_suggestions (member_id, requested_by, kind, summary, points, cited_observation_ids,"
            " model_id, prompt_version, request) values (%s, %s, %s, %s, %s, '{}', %s, %s, %s) returning id",
            (member_id, member_id, KIND, f"{len(agent.created)} of {wanted} proposals from the agent",
             Jsonb({"calls": agent.calls, "fallback": fallback, "turns": turns,
                    "cited_inputs": [r["cited_inputs"] for r in agent.created]}),
             model_id, PROMPT_VERSION, Jsonb({"week_start": start.isoformat(), "tools": [t["name"] for t in TOOLS]})),
        ).fetchone()["id"]
        if agent.created:
            conn.execute("update plan_items set suggestion_id = %s where id = any(%s)",
                         (suggestion_id, [r["id"] for r in agent.created]))
    return {"created": agent.created, "fallback": fallback}
