"""B6 (#14): Today, activity actions (complete, reschedule, swap, skip), feedback and plan completion."""
from datetime import date

import psycopg
import pytest

from plait import clock
from plait.seed import DIANE_ID
from tests.test_week_plan import MONDAY, WEEK, generate, item_url

pytestmark = pytest.mark.usefixtures("diane_as_seeded")


@pytest.fixture(autouse=True)
def tuesday(monkeypatch):
    """The test clock: Tuesday of the test week, unless a test moves it."""
    monkeypatch.setattr(clock, "today", lambda: date(2026, 12, 8))
    return monkeypatch


def move_clock(monkeypatch, day: str):
    monkeypatch.setattr(clock, "today", lambda: date.fromisoformat(day))


def accepted_week(client, *, days=None):
    """Generate Diane's week (engine_class, habit_sleep, sauna_cold) and accept all of it."""
    body = generate(client, DIANE_ID)
    items = {i["activity_id"]: i for i in body["proposed"]}
    for activity_id, item in items.items():
        payload = {"day": days[activity_id]} if days and activity_id in days else {}
        r = client.post(item_url(DIANE_ID, item["id"], "accept"), json=payload)
        assert r.status_code == 200, r.text
    return {a: i["id"] for a, i in items.items()}


def today(client):
    r = client.get(f"/api/members/{DIANE_ID}/today")
    assert r.status_code == 200
    return r.json()


def act(client, item_id, action, body=None, status=200):
    r = client.post(item_url(DIANE_ID, item_id, action), json=body or {})
    assert r.status_code == status, r.text
    return r.json()


def history(client):
    return client.get(f"/api/members/{DIANE_ID}/activity-history").json()["logs"]


# 1 (tracer)
def test_today_is_the_earliest_accepted_item_with_its_instructions(diane_client):
    ids = accepted_week(diane_client, days={"engine_class": "2026-12-09", "sauna_cold": "2026-12-10"})
    body = today(diane_client)
    item = body["item"]
    assert item["id"] == ids["engine_class"] and item["status"] == "accepted"
    assert item["instructions"] and item["duration_minutes"] == 45 and item["where"] == "at_plait"
    assert "equipment" in item and item["easier_alternative_name"] == "Run Club"
    assert item["overdue"] is False
    assert [h["activity_id"] for h in body["habits"]] == ["habit_sleep"]  # daily habits are checked off apart


def test_today_is_empty_with_no_accepted_items(diane_client):
    generate(diane_client, DIANE_ID)
    body = today(diane_client)
    assert body["item"] is None and body["habits"] == [] and body["message"]


# 2
def test_completing_writes_a_log_and_today_moves_on(diane_client):
    ids = accepted_week(diane_client, days={"engine_class": "2026-12-08", "sauna_cold": "2026-12-10"})
    done = act(diane_client, ids["engine_class"], "complete")
    assert done["status"] == "completed" and done["completed_at"]
    assert today(diane_client)["item"]["id"] == ids["sauna_cold"]
    logs = history(diane_client)
    assert [(l["activity_id"], l["kind"]) for l in logs] == [("engine_class", "completed")]
    act(diane_client, ids["engine_class"], "complete", status=409)


def test_completing_a_proposed_item_is_409(diane_client):
    item = generate(diane_client, DIANE_ID)["proposed"][0]
    act(diane_client, item["id"], "complete", status=409)


# 3
def test_time_never_completes_anything(diane_client, tuesday, database_url):
    ids = accepted_week(diane_client, days={"engine_class": "2026-12-08", "sauna_cold": "2026-12-12"})
    move_clock(tuesday, "2026-12-11")  # 3 days past the scheduled day
    item = today(diane_client)["item"]
    assert item["id"] == ids["engine_class"] and item["status"] == "accepted" and item["overdue"] is True
    assert history(diane_client) == []
    with psycopg.connect(database_url) as conn:
        assert conn.execute("select count(*) from activity_logs where member_id = %s", (DIANE_ID,)).fetchone()[0] == 0


# 4
def test_skip_is_logged_and_never_counts_as_completed(diane_client):
    ids = accepted_week(diane_client)
    assert act(diane_client, ids["sauna_cold"], "skip")["status"] == "skipped"
    logs = history(diane_client)
    assert [(l["activity_id"], l["kind"]) for l in logs] == [("sauna_cold", "skipped")]
    review = diane_client.get(f"/api/members/{DIANE_ID}/review", params={"week": WEEK}).json()
    assert review["completed_sessions"] == []
    act(diane_client, ids["sauna_cold"], "complete", status=409)


# 5
def test_swap_removes_the_item_and_proposes_a_different_one(diane_client):
    ids = accepted_week(diane_client)
    body = act(diane_client, ids["engine_class"], "swap")
    assert body["removed"] == ids["engine_class"]
    new = body["replacement"]
    assert new["status"] == "proposed" and new["activity_id"] != "engine_class"
    plan = diane_client.get(f"/api/members/{DIANE_ID}/plan", params={"week": WEEK}).json()
    assert ids["engine_class"] not in [i["id"] for i in plan["accepted"] + plan["proposed"]]
    assert new["id"] in [i["id"] for i in plan["proposed"]]


def test_swap_needs_an_accepted_item(diane_client):
    item = generate(diane_client, DIANE_ID)["proposed"][0]
    act(diane_client, item["id"], "swap", status=409)


# 6
def test_reschedule_to_next_week_stays_accepted_and_keeps_the_old_day(diane_client):
    ids = accepted_week(diane_client, days={"sauna_cold": "2026-12-09"})
    body = act(diane_client, ids["sauna_cold"], "reschedule", {"day": "2026-12-16"})
    assert body["status"] == "accepted" and body["suggested_day"] == "2026-12-16"
    assert body["week_start"] == "2026-12-14"
    assert [h["day"] for h in body["day_history"]] == ["2026-12-09"]


@pytest.mark.parametrize("day", ["2026-12-21", "2026-11-30", "soon"])
def test_reschedule_outside_this_or_next_week_is_422(diane_client, day):
    ids = accepted_week(diane_client)
    act(diane_client, ids["sauna_cold"], "reschedule", {"day": day}, status=422)


# 7
def test_feedback_only_after_completion_and_only_once(diane_client):
    ids = accepted_week(diane_client)
    fb = {"difficulty": "too_hard", "fit": "did_not_fit", "note": "Too early in the day."}
    url = item_url(DIANE_ID, ids["engine_class"], "feedback")
    assert diane_client.post(url, json=fb).status_code == 409
    act(diane_client, ids["engine_class"], "complete")
    r = diane_client.post(url, json=fb)
    assert r.status_code == 201 and r.json()["difficulty"] == "too_hard"
    assert diane_client.post(url, json=fb).status_code == 409
    logs = history(diane_client)
    assert logs[0]["feedback"]["fit"] == "did_not_fit"


@pytest.mark.parametrize("fb", [{"difficulty": "brutal", "fit": "okay"}, {"difficulty": "about_right"},
                                {"difficulty": "about_right", "fit": "okay", "note": "x" * 501},
                                {"difficulty": "about_right", "fit": "okay", "rating": 5}])
def test_invalid_feedback_is_422(diane_client, fb):
    ids = accepted_week(diane_client)
    act(diane_client, ids["engine_class"], "complete")
    assert diane_client.post(item_url(DIANE_ID, ids["engine_class"], "feedback"), json=fb).status_code == 422


def test_the_agent_reads_her_recent_feedback(diane_client, database_url):
    from plait.week import agent
    ids = accepted_week(diane_client)
    act(diane_client, ids["engine_class"], "complete")
    diane_client.post(item_url(DIANE_ID, ids["engine_class"], "feedback"), json={"difficulty": "too_easy", "fit": "fit_well"})
    with psycopg.connect(database_url) as conn:
        fb = agent.recent_feedback(conn, DIANE_ID)
    assert fb[0]["activity_id"] == "engine_class" and fb[0]["difficulty"] == "too_easy" and fb[0]["fit"] == "fit_well"


# 8
def test_jordan_reads_but_gets_403_acting_and_amisha_gets_404(diane_client, jordan_client, amisha_client):
    ids = accepted_week(diane_client)
    assert jordan_client.get(f"/api/members/{DIANE_ID}/today").status_code == 200
    assert jordan_client.get(f"/api/members/{DIANE_ID}/activity-history").status_code == 200
    for action in ("complete", "skip", "swap", "reschedule", "feedback"):
        assert jordan_client.post(item_url(DIANE_ID, ids["engine_class"], action), json={}).status_code == 403
        assert amisha_client.post(item_url(DIANE_ID, ids["engine_class"], action), json={}).status_code == 404
    assert amisha_client.get(f"/api/members/{DIANE_ID}/today").status_code == 404
    assert amisha_client.get(f"/api/members/{DIANE_ID}/review").status_code == 404


# 9
def test_plan_completion_is_the_mean_of_each_items_completion(diane_client, database_url, tuesday):
    scores_before = diane_client.get(f"/api/members/{DIANE_ID}/scores").json()
    ids = accepted_week(diane_client)
    with psycopg.connect(database_url) as conn:  # a strength block she does three times a week
        conn.execute("update plan_items set times_per_week = 3 where id = %s", (ids["engine_class"],))
    for day in ("2026-12-07", "2026-12-08"):
        move_clock(tuesday, day)
        act(diane_client, ids["engine_class"], "complete")
    move_clock(tuesday, "2026-12-09")
    for day in ("2026-12-07", "2026-12-08", "2026-12-09"):
        act(diane_client, ids["habit_sleep"], "complete", {"day": day})
    review = diane_client.get(f"/api/members/{DIANE_ID}/review", params={"week": WEEK}).json()
    completion = review["plan_completion"]
    assert completion["label"] == "Plan completion"
    assert completion["overall"] == round(100 * (2 / 3 + 3 / 7 + 0) / 3)
    assert completion["by_strand"] == {"move": round(100 * 2 / 3), "maint": round(100 * 3 / 7), "mend": 0}
    engine = next(i for i in review["items"] if i["activity_id"] == "engine_class")
    assert engine["status"] == "accepted" and engine["done"] == 2 and engine["target"] == 3
    assert diane_client.get(f"/api/members/{DIANE_ID}/scores").json() == scores_before
    assert "score" not in str({k: v for k, v in review.items() if k != "items"}).replace("plan_completion", "")


def test_plan_completion_is_null_with_no_commitments(diane_client):
    review = diane_client.get(f"/api/members/{DIANE_ID}/review", params={"week": WEEK}).json()
    assert review["plan_completion"]["overall"] is None and review["plan_completion"]["by_strand"] == {}


# 10
def test_checking_off_a_habit_twice_on_one_day_counts_once(diane_client):
    ids = accepted_week(diane_client)
    first = act(diane_client, ids["habit_sleep"], "complete")
    again = act(diane_client, ids["habit_sleep"], "complete")
    assert first["done"] == 1 and again["done"] == 1 and again["status"] == "accepted"
    assert [l["kind"] for l in history(diane_client)] == ["completed"]
    assert next(h for h in today(diane_client)["habits"])["checked_today"] is True


@pytest.mark.parametrize("day", ["2026-12-14", "2026-12-09"])  # next week; tomorrow
def test_a_habit_check_outside_its_week_or_in_the_future_is_422(diane_client, day):
    ids = accepted_week(diane_client)
    act(diane_client, ids["habit_sleep"], "complete", {"day": day}, status=422)


# 11
def test_a_past_session_not_completed_is_missed_but_stays_accepted(diane_client, tuesday):
    ids = accepted_week(diane_client, days={"engine_class": "2026-12-08", "sauna_cold": "2026-12-12"})
    move_clock(tuesday, "2026-12-14")
    review = diane_client.get(f"/api/members/{DIANE_ID}/review", params={"week": WEEK}).json()
    assert [s["activity_id"] for s in review["missed_sessions"]] == ["engine_class", "sauna_cold"]
    assert all(s["status"] == "accepted" for s in review["missed_sessions"])
    plan = diane_client.get(f"/api/members/{DIANE_ID}/plan", params={"week": WEEK}).json()
    engine = next(i for i in plan["accepted"] if i["id"] == ids["engine_class"])
    assert engine["missed"] is True and engine["overdue"] is True and engine["status"] == "accepted"
    assert review["plan_completion"]["overall"] == 0


def test_the_review_includes_the_weavers_note_for_that_week(diane_client, jordan_client, database_url):
    from plait.seed import JORDAN_ID
    with psycopg.connect(database_url) as conn:
        conn.execute("insert into review_notes (member_id, author_id, body, created_at) values"
                     " (%s, %s, 'Great first week.', '2026-12-09T15:00:00Z'),"
                     " (%s, %s, 'Older note.', '2026-11-20T15:00:00Z')",
                     (DIANE_ID, JORDAN_ID, DIANE_ID, JORDAN_ID))
    review = diane_client.get(f"/api/members/{DIANE_ID}/review", params={"week": WEEK}).json()
    assert [n["body"] for n in review["weaver_notes"]] == ["Great first week."]
    assert review["weaver_notes"][0]["label"] == "Weaver note"
    with psycopg.connect(database_url) as conn:
        conn.execute("delete from review_notes where member_id = %s", (DIANE_ID,))
