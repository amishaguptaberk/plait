"""B4 (#11): weekly proposals she controls, from the deterministic ranker."""
from datetime import date, datetime, timedelta, timezone

import psycopg
import pytest

from plait.catalog.data import CLUB_HOURS, SIMULATED
from plait.seed import DIANE_ID
from tests.test_assessment_logic import all_answers, submission

pytestmark = pytest.mark.usefixtures("diane_as_seeded")

WEEK = "2026-12-07"  # a Monday
MONDAY = date(2026, 12, 7)


def submit(client, member_id, **overrides):
    r = client.post(f"/api/members/{member_id}/assessments", json={"kind": "intake", **submission(**overrides)})
    assert r.status_code == 201, r.text
    return r.json()


def week(**changes):
    return submission()["your_week"] | changes


def generate(client, member_id, week_of=WEEK):
    r = client.post(f"/api/members/{member_id}/plan/generate", json={"week": week_of})
    assert r.status_code == 200, r.text
    return r.json()


def plan(client, member_id):
    return client.get(f"/api/members/{member_id}/plan", params={"week": WEEK}).json()


def item_url(member_id, item_id, action=None):
    return f"/api/members/{member_id}/plan-items/{item_id}" + (f"/{action}" if action else "")


def counted_times(items):
    return sum(i["times_per_week"] for i in items if i["where"] in ("at_plait", "outdoors"))


# 1 (tracer)
def test_dianes_week_is_the_three_activities_worked_out_by_hand(diane_client):
    # Diane's goals: strength, sleep, health; no confirmed priorities. Eligible scores (2 per goal tag):
    # habit_sleep 4 (maint), lifestyle_coaching 4 (maint), sauna_cold 4 (mend), then the 2s, of which
    # engine_class is first by id. One per strand: habit_sleep, sauna_cold, engine_class.
    body = generate(diane_client, DIANE_ID)
    assert body["status"] == "ok" and body["shortfall"] is None
    assert sorted(i["activity_id"] for i in body["proposed"]) == ["engine_class", "habit_sleep", "sauna_cold"]
    assert all(i["status"] == "proposed" and i["method"] == "deterministic_ranker" for i in body["proposed"])
    assert body["accepted"] == [] and body["labels"] == {
        "proposed": "Proposed", "accepted": "Commitments", "finished": "Done or skipped"}
    assert body["week_start"] == WEEK and body["week_end"] == "2026-12-13"


def test_week_defaults_to_the_current_iso_week(diane_client):
    body = diane_client.post(f"/api/members/{DIANE_ID}/plan/generate", json={}).json()
    today = datetime.now(timezone.utc).date()  # weeks are in UTC
    assert body["week_start"] == (today - timedelta(days=today.weekday())).isoformat()


def test_top_priority_strand_adds_one_point(diane_client):
    diane_client.put(f"/api/members/{DIANE_ID}/priorities", json={"priorities": ["mind", "move", "mend", "maint"]})
    body = generate(diane_client, DIANE_ID)
    # Mind gets +1: flow_breathwork 3 now beats engine_class 2 for the third pick.
    assert sorted(i["activity_id"] for i in body["proposed"]) == ["flow_breathwork", "habit_sleep", "sauna_cold"]
    breath = next(i for i in body["proposed"] if i["activity_id"] == "flow_breathwork")
    assert {"type": "priority", "id": "mind"} in breath["cited_inputs"]
    assert "Mind is your top priority" in breath["reason"]


# 2
def test_every_cited_input_resolves_and_each_reason_names_a_match(diane_client):
    body = generate(diane_client, DIANE_ID)
    goals = diane_client.get(f"/api/members/{DIANE_ID}/assessment").json()["goals"]
    prefs = {p["id"] for p in diane_client.get(f"/api/members/{DIANE_ID}/preferences").json()["preferences"]}
    priorities = diane_client.get(f"/api/members/{DIANE_ID}/focus").json()["confirmed"]["priorities"] or []
    for item in body["proposed"]:
        assert item["cited_inputs"]
        for c in item["cited_inputs"]:
            if c["type"] == "goal":
                assert c["id"] in goals
            elif c["type"] == "preference":
                assert c["id"] in prefs
            else:
                assert c["type"] == "priority" and priorities and c["id"] == priorities[0]
        assert "Serves your goal" in item["reason"] or "fits your" in item["reason"]
        assert set(item["goals"]) <= set(goals)


# 3
def test_two_sessions_a_week_gives_two_proposals_on_different_days(make_member):
    member_id, client = make_member("member")
    submit(client, member_id, your_week=week(sessions_per_week=2))
    body = generate(client, member_id)
    assert len(body["proposed"]) == 2
    assert len({i["suggested_day"] for i in body["proposed"]}) == 2
    assert body["shortfall"]["code"] == "sessions_per_week"


# 4
def test_regenerating_keeps_accepted_and_replaces_the_rest(diane_client):
    first = generate(diane_client, DIANE_ID)["proposed"]
    kept = first[0]
    assert diane_client.post(item_url(DIANE_ID, kept["id"], "accept")).status_code == 200
    again = generate(diane_client, DIANE_ID)
    assert [i["id"] for i in again["accepted"]] == [kept["id"]]
    assert len(again["proposed"]) == 2
    assert not {i["id"] for i in again["proposed"]} & {i["id"] for i in first}
    assert kept["activity_id"] not in {i["activity_id"] for i in again["proposed"]}
    assert len(again["accepted"]) + len(again["proposed"]) <= 3
    assert len({i["suggested_day"] for i in again["accepted"] + again["proposed"]}) == 3
    assert counted_times(again["accepted"] + again["proposed"]) <= 3


# 5
def test_replace_gives_a_new_activity_and_removes_the_old_item(diane_client, database_url):
    items = generate(diane_client, DIANE_ID)["proposed"]
    old = items[0]
    r = diane_client.post(item_url(DIANE_ID, old["id"], "replace"))
    assert r.status_code == 200
    new = r.json()["replacement"]
    assert new["status"] == "proposed"
    assert new["activity_id"] not in {i["activity_id"] for i in items}
    with psycopg.connect(database_url) as conn:
        assert conn.execute("select status from plan_items where id = %s", (old["id"],)).fetchone()[0] == "removed"
    assert old["id"] not in [i["id"] for i in plan(diane_client, DIANE_ID)["proposed"]]


# 6
def test_accepting_an_accepted_item_is_409(diane_client):
    item = generate(diane_client, DIANE_ID)["proposed"][0]
    assert diane_client.post(item_url(DIANE_ID, item["id"], "accept")).status_code == 200
    assert diane_client.post(item_url(DIANE_ID, item["id"], "accept")).status_code == 409


def test_accept_with_a_day_edit_and_remove(diane_client):
    items = generate(diane_client, DIANE_ID)["proposed"]
    r = diane_client.post(item_url(DIANE_ID, items[0]["id"], "accept"), json={"day": "2026-12-12"})
    assert r.json()["status"] == "accepted" and r.json()["suggested_day"] == "2026-12-12"
    assert diane_client.post(item_url(DIANE_ID, items[1]["id"], "accept"),
                             json={"day": "2026-12-20"}).status_code == 422
    r = diane_client.patch(item_url(DIANE_ID, items[1]["id"]), json={"day": "2026-12-11", "note": "After work"})
    assert r.json()["suggested_day"] == "2026-12-11" and r.json()["note"] == "After work"
    r = diane_client.post(item_url(DIANE_ID, items[2]["id"], "remove"))
    assert r.json()["status"] == "removed"
    summary = plan(diane_client, DIANE_ID)
    assert [i["id"] for i in summary["accepted"]] == [items[0]["id"]]
    assert [i["id"] for i in summary["proposed"]] == [items[1]["id"]]


def test_preview_has_instructions_and_the_easier_alternative(diane_client):
    items = generate(diane_client, DIANE_ID)["proposed"]
    engine = next(i for i in items if i["activity_id"] == "engine_class")
    r = diane_client.get(item_url(DIANE_ID, engine["id"]))
    assert r.status_code == 200
    body = r.json()
    assert body["activity"]["instructions"] and body["activity"]["difficulty"] == "hard"
    assert body["easier_alternative"]["id"] == "run_club"


# 7
def test_accepting_all_three_leaves_scores_and_observations_unchanged(diane_client, database_url):
    def snapshot():
        with psycopg.connect(database_url) as conn:
            obs = conn.execute("select * from observations where member_id = %s order by id", (DIANE_ID,)).fetchall()
        return diane_client.get(f"/api/members/{DIANE_ID}/scores").json(), obs

    before = snapshot()
    for item in generate(diane_client, DIANE_ID)["proposed"]:
        assert diane_client.post(item_url(DIANE_ID, item["id"], "accept")).status_code == 200
    assert snapshot() == before
    assert len(plan(diane_client, DIANE_ID)["accepted"]) == 3


# 8
def test_significant_pain_proposes_nothing(make_member):
    member_id, client = make_member("member")
    submit(client, member_id, answers=all_answers(pain="significant"), pain_note="Knee")
    body = generate(client, member_id)
    assert body["status"] == "weaver_required" and body["proposed"] == []
    assert body["message"] == "Your Weaver will build your first week with you."


# 9
def test_jordan_reads_but_gets_403_accepting_and_amisha_404(diane_client, jordan_client, amisha_client):
    item = generate(diane_client, DIANE_ID)["proposed"][0]
    assert jordan_client.get(f"/api/members/{DIANE_ID}/plan", params={"week": WEEK}).status_code == 200
    assert jordan_client.post(item_url(DIANE_ID, item["id"], "accept")).status_code == 403
    assert jordan_client.post(f"/api/members/{DIANE_ID}/plan/generate", json={"week": WEEK}).status_code == 403
    assert amisha_client.get(f"/api/members/{DIANE_ID}/plan", params={"week": WEEK}).status_code == 404
    assert amisha_client.post(item_url(DIANE_ID, item["id"], "accept")).status_code == 404


def test_an_unassigned_weaver_gets_404(make_member, diane_client):
    item = generate(diane_client, DIANE_ID)["proposed"][0]
    _, weaver = make_member("weaver")
    assert weaver.get(f"/api/members/{DIANE_ID}/plan", params={"week": WEEK}).status_code == 404
    assert weaver.post(item_url(DIANE_ID, item["id"], "accept")).status_code == 404


# 10
def test_a_proposed_strength_class_is_at_plait_in_club_hours_and_simulated(make_member):
    member_id, client = make_member("member")
    submit(client, member_id, goals=["strength", "fat"], your_week=week(minutes_per_session=60))
    body = generate(client, member_id)
    strength = next(i for i in body["proposed"] if i["activity_id"] == "strength_class")
    assert strength["where"] == "at_plait"
    assert strength["availability_label"] == SIMULATED
    day = date.fromisoformat(strength["suggested_day"])
    assert day.weekday() < 5
    opens, closes = CLUB_HOURS[("mon", "tue", "wed", "thu", "fri")[day.weekday()]]
    assert opens <= strength["suggested_time"] <= closes
    assert 1 <= strength["times_per_week"] <= 7 and strength["goals"] == ["strength", "fat"]


# 11
def test_at_plait_times_stay_within_sessions_and_a_water_habit_still_fits(make_member):
    member_id, client = make_member("member")
    submit(client, member_id, goals=["nutrition", "health"], your_week=week(sessions_per_week=3))
    body = generate(client, member_id)
    items = body["proposed"]
    water = next(i for i in items if i["activity_id"] == "habit_water")
    assert water["where"] == "on_your_own" and water["times_per_week"] == 7
    assert counted_times(items) <= 3 and len(items) <= 3
    for i in items:
        accepted = client.post(item_url(member_id, i["id"], "accept"))
        assert accepted.status_code == 200
    assert counted_times(generate(client, member_id)["accepted"]) <= 3


def test_fewer_eligible_gives_a_shortfall(make_member, fake_model):
    member_id, client = make_member("member")
    text = "No water tracking, no protein counting, no affirmations"
    fake_model._queue.append({"candidates": [
        {"category": "activity_dislike", "statement": s, "quote": q, "field": "tell_me_more"}
        for s, q in (("No water tracking", "No water tracking"), ("No protein counting", "no protein counting"),
                     ("No affirmations", "no affirmations"))]})
    # 10-minute sessions at home with no equipment: only the four habits fit, and she dislikes three.
    heard = submit(client, member_id, your_week=week(minutes_per_session=10, locations=["home"], home_equipment=[],
                                                     tell_me_more=text))["heard"]["candidates"]
    for c in heard:
        client.post(f"/api/members/{member_id}/heard/{c['id']}/confirm")
    body = generate(client, member_id)
    assert [i["activity_id"] for i in body["proposed"]] == ["habit_sleep"]
    assert body["shortfall"] == {"code": "few_eligible", "message": "Only 1 activity fit what you told us this week."}
