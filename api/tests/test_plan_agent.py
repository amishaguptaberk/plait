"""B5 (#13): the constrained recommendation agent, driven by the scripted fake model."""
from types import SimpleNamespace

import psycopg
import pytest

from plait.app import app, get_model
from plait.model_client import ModelTransientError, NoCredentialClient
from plait.seed import DIANE_ID
from tests.test_week_plan import WEEK, generate

pytestmark = pytest.mark.usefixtures("diane_as_seeded")

FIVE_TOOLS = ["get_member_preferences", "get_eligible_activities", "get_recent_feedback",
              "get_current_plan", "propose_plan_item"]


def call(name="propose_plan_item", n=1, **args):
    return SimpleNamespace(type="tool_use", id=f"toolu_{name}_{n}", name=name, input=args)


def turn(*blocks, stop="tool_use"):
    return SimpleNamespace(stop_reason=stop, content=list(blocks))


def done(text="That's her week."):
    return turn(SimpleNamespace(type="text", text=text), stop="end_turn")


def proposal(activity_id, day="2026-12-08", reason="Builds the strength you asked for.", cited=None, n=1, **extra):
    return call(n=n, activity_id=activity_id, suggested_day=day, reason=reason,
                cited_inputs=cited if cited is not None else [{"type": "goal", "id": "strength"}], **extra)


def tool_results(fake, request_index):
    """The tool_result blocks the server sent back in request N (the last user message)."""
    return fake.requests[request_index]["messages"][-1]["content"]


def runs(database_url):
    with psycopg.connect(database_url) as conn:
        return conn.execute(
            "select model_id, prompt_version, points from ai_suggestions"
            " where member_id = %s and kind = 'plan_agent' order by created_at", (DIANE_ID,)).fetchall()


def live_rows(database_url):
    with psycopg.connect(database_url) as conn:
        return conn.execute("select activity_id, status, method from plan_items where member_id = %s"
                            " and status <> 'removed' order by created_at", (DIANE_ID,)).fetchall()


# 1 (tracer)
def test_three_valid_proposals_give_three_proposed_agent_items(diane_client, fake_model):
    fake_model._queue[:] = [turn(proposal("habit_sleep", "2026-12-07", cited=[{"type": "goal", "id": "sleep"}], n=1),
                                 proposal("sauna_cold", "2026-12-09", n=2),
                                 proposal("engine_class", "2026-12-11", n=3))]
    body = generate(diane_client, DIANE_ID)
    assert sorted(i["activity_id"] for i in body["proposed"]) == ["engine_class", "habit_sleep", "sauna_cold"]
    assert all(i["status"] == "proposed" and i["method"] == "agent" for i in body["proposed"])
    assert body["generation"] == {"method": "agent", "fallback": None}
    assert len(fake_model.requests) == 1  # stopped as soon as 3 valid proposals existed
    sauna = next(i for i in body["proposed"] if i["activity_id"] == "sauna_cold")
    assert sauna["suggested_day"] == "2026-12-09" and sauna["reason"] == "Builds the strength you asked for."
    assert sauna["cited_inputs"] == [{"type": "goal", "id": "strength"}]


# 2
def test_the_model_is_offered_exactly_the_five_tools_and_no_observation_tool(diane_client, fake_model):
    fake_model._queue[:] = [done()]
    generate(diane_client, DIANE_ID)
    tools = fake_model.requests[0]["tools"]
    assert sorted(t["name"] for t in tools) == sorted(FIVE_TOOLS)
    text = str(tools).lower()
    assert not any(word in text for word in ("observation", "document", "lab", "dexa", "score"))
    schema = next(t for t in tools if t["name"] == "propose_plan_item")["input_schema"]
    assert schema["additionalProperties"] is False
    assert sorted(schema["required"]) == ["activity_id", "cited_inputs", "reason", "suggested_day"]


def test_read_tools_return_her_confirmed_data(diane_client, fake_model):
    fake_model._queue[:] = [turn(call("get_member_preferences", 1), call("get_eligible_activities", 2),
                                 call("get_recent_feedback", 3), call("get_current_plan", 4)), done()]
    generate(diane_client, DIANE_ID)
    import json
    results = {r["tool_use_id"]: json.loads(r["content"]) for r in tool_results(fake_model, 1)}
    prefs = results["toolu_get_member_preferences_1"]
    assert [g["id"] for g in prefs["goals"]] == ["strength", "sleep", "health"]
    assert all(set(p) == {"id", "key", "value"} for p in prefs["preferences"])
    eligible = {a["id"] for a in results["toolu_get_eligible_activities_2"]["activities"]}
    assert "engine_class" in eligible and "strength_class" not in eligible  # 60 min is too long for her
    assert results["toolu_get_recent_feedback_3"] == {"feedback": []}
    current = results["toolu_get_current_plan_4"]
    assert current["week_start"] == WEEK and current["items"] == [] and current["proposals_left"] == 3


# 3
def test_a_pick_outside_the_eligible_set_is_rejected_and_creates_nothing(diane_client, fake_model, database_url):
    fake_model._queue[:] = [turn(proposal("strength_class")), done()]
    body = generate(diane_client, DIANE_ID)
    result = tool_results(fake_model, 1)[0]
    assert result["is_error"] is True and "not in her eligible activities" in result["content"]
    assert "strength_class" not in [i["activity_id"] for i in body["proposed"]]
    assert all(m == "deterministic_ranker" for _, _, m in live_rows(database_url))


# 4
def test_a_citation_that_does_not_resolve_is_rejected(diane_client, fake_model):
    ghost = "00000000-0000-0000-0000-000000000000"
    fake_model._queue[:] = [turn(proposal("sauna_cold", cited=[{"type": "preference", "id": ghost}])), done()]
    body = generate(diane_client, DIANE_ID)
    result = tool_results(fake_model, 1)[0]
    assert result["is_error"] is True and ghost in result["content"]
    assert all(i["method"] == "deterministic_ranker" for i in body["proposed"])


def test_a_preference_citation_that_resolves_is_accepted(diane_client, fake_model):
    prefs = diane_client.get(f"/api/members/{DIANE_ID}/preferences").json()["preferences"]
    minutes = next(p for p in prefs if p["key"] == "minutes_per_session")
    cited = [{"type": "preference", "id": minutes["id"]}, {"type": "goal", "id": "strength"}]
    fake_model._queue[:] = [turn(proposal("engine_class", cited=cited)), done()]
    body = generate(diane_client, DIANE_ID)
    engine = next(i for i in body["proposed"] if i["activity_id"] == "engine_class")
    assert engine["method"] == "agent" and engine["cited_inputs"] == cited


# 5
def test_an_extra_status_field_is_rejected_by_the_schema(diane_client, fake_model, database_url):
    fake_model._queue[:] = [turn(proposal("sauna_cold", status="accepted")), done()]
    body = generate(diane_client, DIANE_ID)
    result = tool_results(fake_model, 1)[0]
    assert result["is_error"] is True and "status" in result["content"]
    assert body["accepted"] == [] and all(s == "proposed" for _, s, _ in live_rows(database_url))
    assert all(i["method"] == "deterministic_ranker" for i in body["proposed"])


@pytest.mark.parametrize("change,message", [
    ({"suggested_day": "2026-12-14"}, "outside this week"),
    ({"reason": "   "}, "reason"),
    ({"reason": "x" * 281}, "280"),
    ({"cited_inputs": []}, "cite"),
])
def test_other_invalid_proposals_are_rejected(diane_client, fake_model, change, message):
    args = {"activity_id": "sauna_cold", "suggested_day": "2026-12-08",
            "reason": "Helps recovery.", "cited_inputs": [{"type": "goal", "id": "strength"}]} | change
    fake_model._queue[:] = [turn(call(**args)), done()]
    body = generate(diane_client, DIANE_ID)
    result = tool_results(fake_model, 1)[0]
    assert result["is_error"] is True and message in result["content"]
    assert all(i["method"] == "deterministic_ranker" for i in body["proposed"])


def test_an_activity_already_in_the_week_is_rejected(diane_client, fake_model):
    fake_model._queue[:] = [turn(proposal("sauna_cold", n=1), proposal("sauna_cold", "2026-12-10", n=2)), done()]
    body = generate(diane_client, DIANE_ID)
    assert tool_results(fake_model, 1)[0].get("is_error") is not True
    second = tool_results(fake_model, 1)[1]
    assert second["is_error"] is True and "already in her week" in second["content"]
    assert [i["activity_id"] for i in body["proposed"]].count("sauna_cold") == 1


def test_a_proposal_past_her_sessions_per_week_is_rejected(make_member, fake_model, database_url):
    from tests.test_week_plan import submit, week
    member_id, client = make_member("member")
    submit(client, member_id, your_week=week(sessions_per_week=1))
    fake_model._queue[:] = [turn(proposal("habit_sleep", "2026-12-07", cited=[{"type": "goal", "id": "sleep"}], n=1),
                                 proposal("sauna_cold", n=2)), done()]
    body = generate(client, member_id)
    assert len(body["proposed"]) == 1 and body["proposed"][0]["activity_id"] == "habit_sleep"
    with psycopg.connect(database_url) as conn:
        (points,), = conn.execute("select points from ai_suggestions where member_id = %s", (member_id,)).fetchall()
    assert points["calls"][1]["accepted"] is False and "sessions per week (1)" in points["calls"][1]["rejection"]
    assert len(fake_model.requests) == 1  # her one session is filled, so the loop stops


def test_no_tool_can_accept_an_item(diane_client, fake_model):
    fake_model._queue[:] = [turn(call("accept_plan_item", activity_id="sauna_cold")), done()]
    body = generate(diane_client, DIANE_ID)
    result = tool_results(fake_model, 1)[0]
    assert result["is_error"] is True and "unknown tool" in result["content"]
    assert body["accepted"] == []


# 6
def test_eight_invalid_turns_end_the_loop_and_the_ranker_fills_three(diane_client, fake_model):
    fake_model._queue[:] = [turn(proposal("strength_class", n=k)) for k in range(9)]
    body = generate(diane_client, DIANE_ID)
    assert len(fake_model.requests) == 8
    assert sorted(i["activity_id"] for i in body["proposed"]) == ["engine_class", "habit_sleep", "sauna_cold"]
    assert all(i["method"] == "deterministic_ranker" for i in body["proposed"])
    assert body["generation"]["method"] == "deterministic_ranker"
    assert body["generation"]["fallback"]["code"] == "turn_limit"


def test_an_agent_shortfall_is_filled_by_the_ranker_with_each_item_labeled(diane_client, fake_model):
    fake_model._queue[:] = [turn(proposal("flow_breathwork", cited=[{"type": "goal", "id": "sleep"}])), done()]
    body = generate(diane_client, DIANE_ID)
    methods = {i["activity_id"]: i["method"] for i in body["proposed"]}
    assert methods == {"flow_breathwork": "agent", "habit_sleep": "deterministic_ranker",
                       "sauna_cold": "deterministic_ranker"}
    assert body["generation"]["method"] == "mixed"
    assert body["generation"]["fallback"]["code"] == "agent_shortfall"


# 7
def test_a_refusal_on_the_first_turn_falls_back_with_the_reason(diane_client, fake_model, database_url):
    fake_model._queue[:] = [turn(SimpleNamespace(type="text", text="I can't help."), stop="refusal")]
    body = generate(diane_client, DIANE_ID)
    assert len(body["proposed"]) == 3 and all(i["method"] == "deterministic_ranker" for i in body["proposed"])
    assert body["generation"]["fallback"]["code"] == "refusal"
    assert body["generation"]["fallback"]["message"]
    (_, _, points), = runs(database_url)
    assert points["fallback"] == "refusal"


def test_an_api_error_falls_back_with_the_reason(diane_client, fake_model, database_url):
    fake_model._queue[:] = [ModelTransientError("gateway unavailable after retries")]
    body = generate(diane_client, DIANE_ID)
    assert body["generation"]["fallback"]["code"] == "api_error"
    assert len(body["proposed"]) == 3
    (_, _, points), = runs(database_url)
    assert points["fallback"] == "api_error"


def test_an_invalid_response_falls_back_with_the_reason(diane_client, fake_model):
    fake_model._queue[:] = [turn(stop="max_tokens")]
    body = generate(diane_client, DIANE_ID)
    assert body["generation"]["fallback"]["code"] == "invalid_response"
    assert len(body["proposed"]) == 3


def test_without_a_credential_the_ranker_is_used_and_no_run_is_recorded(diane_client, database_url):
    app.dependency_overrides[get_model] = lambda: NoCredentialClient()
    body = generate(diane_client, DIANE_ID)
    assert all(i["method"] == "deterministic_ranker" for i in body["proposed"])
    assert body["generation"] == {"method": "deterministic_ranker", "fallback": {
        "code": "no_credential", "message": body["generation"]["fallback"]["message"]}}
    assert runs(database_url) == []


# 8
def test_the_run_record_lists_every_call_with_its_outcome(diane_client, fake_model, database_url):
    fake_model._queue[:] = [turn(call("get_eligible_activities", 1), proposal("strength_class", n=2)),
                            turn(proposal("sauna_cold", n=3)), done()]
    generate(diane_client, DIANE_ID)
    (model_id, prompt_version, points), = runs(database_url)
    assert model_id and prompt_version == "plan-agent-v1"
    assert [(c["name"], c["accepted"]) for c in points["calls"]] == [
        ("get_eligible_activities", True), ("propose_plan_item", False), ("propose_plan_item", True)]
    assert "eligible" in points["calls"][1]["rejection"] and points["calls"][2]["rejection"] is None
    assert points["calls"][2]["cited_inputs"] == [{"type": "goal", "id": "strength"}]
    assert points["fallback"] == "agent_shortfall"
