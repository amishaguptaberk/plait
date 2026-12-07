"""B2 (#7): "Here's what we heard" candidates, confirm/edit/remove, priorities and suggested focus."""
import json

import psycopg
import pytest

from plait.app import app, get_model
from plait.assessment.heard import UNAVAILABLE
from plait.model_client import ModelBadResponse, NoCredentialClient
from plait.seed import DIANE_ID
from tests.test_assessment_logic import all_answers, submission

TEXT = "I hate running, mornings work best"


@pytest.fixture(autouse=True)
def diane_back_to_her_seeded_intake(database_url):
    """Diane is shared across tests: keep only her seeded intake, with no heard items or choices."""
    def reset():
        with psycopg.connect(database_url) as conn:
            conn.execute("delete from preferences where member_id = %s and source = 'heard'", (DIANE_ID,))
            conn.execute("delete from ai_suggestions where member_id = %s and kind = 'heard_extraction'", (DIANE_ID,))
            conn.execute("delete from strand_choices where member_id = %s", (DIANE_ID,))
            conn.execute("delete from assessment_responses where member_id = %s and seed_source is null", (DIANE_ID,))
    reset()
    yield
    reset()


def submit(client, member_id, kind="intake", **overrides):
    return client.post(f"/api/members/{member_id}/assessments", json={"kind": kind, **submission(**overrides)})


def week(text):
    return submission()["your_week"] | {"tell_me_more": text}


def cand(category, statement, quote, field="tell_me_more"):
    return {"category": category, "statement": statement, "quote": quote, "field": field}


TWO = {"candidates": [
    cand("activity_dislike", "Doesn't want running in the plan", "I hate running"),
    cand("schedule_preference", "Prefers morning sessions", "mornings work best"),
]}


def heard_url(member_id, pref_id=None, action=None):
    url = f"/api/members/{member_id}/heard"
    if pref_id:
        url += f"/{pref_id}"
    return url + (f"/{action}" if action else "")


def prefs(client, member_id):
    return client.get(f"/api/members/{member_id}/preferences").json()["preferences"]


def heard_prefs(client, member_id):
    return [p for p in prefs(client, member_id) if p["source"] == "heard"]


# 1 (tracer)
def test_free_text_gives_two_candidates_each_quoting_her_words(diane_client, fake_model, database_url):
    fake_model._queue.append(TWO)
    r = submit(diane_client, DIANE_ID, your_week=week(TEXT))
    assert r.status_code == 201
    h = r.json()["heard"]
    assert h["available"] is True
    assert [(c["category"], c["quote"], c["status"]) for c in h["candidates"]] == [
        ("activity_dislike", "I hate running", "candidate"),
        ("schedule_preference", "mornings work best", "candidate"),
    ]
    assert all(c["quote"] in TEXT and c["source_field"] == "tell_me_more" for c in h["candidates"])
    assert len(fake_model.requests) == 1
    with psycopg.connect(database_url) as conn:
        model_id, version, kind = conn.execute(
            "select model_id, prompt_version, kind from ai_suggestions where member_id = %s and kind = 'heard_extraction'",
            (DIANE_ID,)).fetchone()
    assert (model_id, version) == ("claude-opus-5-5", "heard-v1")


def test_candidates_are_not_preferences_until_confirmed(diane_client, fake_model):
    fake_model._queue.append(TWO)
    submit(diane_client, DIANE_ID, your_week=week(TEXT))
    assert heard_prefs(diane_client, DIANE_ID) == []
    items = diane_client.get(heard_url(DIANE_ID)).json()["items"]
    assert [i["status"] for i in items] == ["candidate", "candidate"]


# 2
def test_candidate_whose_quote_is_not_her_text_is_rejected(diane_client, fake_model):
    fake_model._queue.append({"candidates": [
        cand("activity_dislike", "Doesn't want running", "I hate running"),
        cand("activity_like", "Loves swimming", "I love swimming"),
    ]})
    h = submit(diane_client, DIANE_ID, your_week=week(TEXT)).json()["heard"]
    assert [c["quote"] for c in h["candidates"]] == ["I hate running"]
    assert [i["quote"] for i in diane_client.get(heard_url(DIANE_ID)).json()["items"]] == ["I hate running"]


def test_quote_check_collapses_whitespace(diane_client, fake_model):
    fake_model._queue.append({"candidates": [cand("schedule_preference", "Mornings", "mornings   work\nbest")]})
    h = submit(diane_client, DIANE_ID, your_week=week("I hate running,  mornings work best")).json()["heard"]
    assert len(h["candidates"]) == 1


def test_malformed_candidates_are_rejected(diane_client, fake_model):
    fake_model._queue.append({"candidates": [
        cand("diet", "Not a category", "I hate running"),
        cand("activity_dislike", "x" * 201, "I hate running"),
        cand("activity_dislike", "  ", "I hate running"),
        cand("activity_dislike", "Empty quote", "   "),
    ]})
    assert submit(diane_client, DIANE_ID, your_week=week(TEXT)).json()["heard"]["candidates"] == []


def test_every_free_text_field_is_read(make_member, fake_model):
    member_id, client = make_member("member")
    fake_model._queue.append({"candidates": [
        cand("schedule_preference", "Mornings", "mornings work best", "tell_me_more"),
        cand("limitation_note", "Knee pain on stairs", "worse on stairs", "pain_description"),
        cand("other", "Wants to hike", "hike the Inca Trail", "other_goal"),
        cand("motivation", "Wants to keep up with her kids", "keep up with my kids", "in_your_own_words"),
    ]})
    r = submit(client, member_id, answers=all_answers(pain="minor"), pain_note="Left knee, worse on stairs",
               goals=["strength", "other"], goal_details={"other_text": "Hike the Inca Trail? I want to hike the Inca Trail"},
               why={"tags": [], "text": "I want to keep up with my kids"}, your_week=week(TEXT))
    assert [c["source_field"] for c in r.json()["heard"]["candidates"]] == [
        "tell_me_more", "pain_description", "other_goal", "in_your_own_words"]


def test_no_free_text_skips_the_model(diane_client, fake_model):
    h = submit(diane_client, DIANE_ID).json()["heard"]
    assert h == {"available": True, "reason": None, "candidates": [], "free_text": {}}
    assert fake_model.requests == []


# 3
def test_no_credential_stores_no_candidates_and_keeps_her_text_verbatim(diane_client, database_url):
    app.dependency_overrides[get_model] = lambda: NoCredentialClient()
    try:
        text = "  I hate running,\n mornings work best  "
        r = submit(diane_client, DIANE_ID, your_week=week(text))
    finally:
        app.dependency_overrides.pop(get_model, None)
    assert r.status_code == 201
    h = r.json()["heard"]
    assert h["available"] is False and h["reason"] == UNAVAILABLE and h["candidates"] == []
    assert h["free_text"] == {"tell_me_more": text}
    assert diane_client.get(heard_url(DIANE_ID)).json()["items"] == []
    stored = diane_client.get(f"/api/members/{DIANE_ID}/assessment").json()["your_week"]["tell_me_more"]
    assert stored == text
    with psycopg.connect(database_url) as conn:
        assert conn.execute("select count(*) from ai_suggestions where kind = 'heard_extraction'").fetchone()[0] == 0


def test_model_failure_keeps_the_submission(diane_client, fake_model):
    fake_model._queue.append(ModelBadResponse("model returned no text"))
    r = submit(diane_client, DIANE_ID, your_week=week(TEXT))
    assert r.status_code == 201 and r.json()["heard"]["available"] is False
    assert r.json()["scores"]["overall"] is not None


# 4
def test_confirm_one_remove_the_other_leaves_only_the_confirmed(diane_client, fake_model):
    fake_model._queue.append(TWO)
    dislike, morning = submit(diane_client, DIANE_ID, your_week=week(TEXT)).json()["heard"]["candidates"]
    r = diane_client.post(heard_url(DIANE_ID, dislike["id"], "confirm"))
    assert r.status_code == 200 and r.json()["status"] == "confirmed"
    r = diane_client.post(heard_url(DIANE_ID, morning["id"], "remove"))
    assert r.status_code == 200 and r.json()["status"] == "removed"
    assert [(p["key"], p["value"], p["quote"]) for p in heard_prefs(diane_client, DIANE_ID)] == [
        ("activity_dislike", "Doesn't want running in the plan", "I hate running")]
    assert [i["id"] for i in diane_client.get(heard_url(DIANE_ID)).json()["items"]] == [dislike["id"]]
    assert diane_client.post(heard_url(DIANE_ID, morning["id"], "confirm")).status_code == 404


# 5
def test_editing_a_statement_keeps_the_quote_and_confirms(diane_client, fake_model):
    fake_model._queue.append(TWO)
    dislike = submit(diane_client, DIANE_ID, your_week=week(TEXT)).json()["heard"]["candidates"][0]
    r = diane_client.patch(heard_url(DIANE_ID, dislike["id"]), json={"statement": "No running at all"})
    assert r.status_code == 200
    assert r.json()["statement"] == "No running at all"
    assert r.json()["quote"] == "I hate running" and r.json()["status"] == "confirmed"
    assert diane_client.patch(heard_url(DIANE_ID, dislike["id"]), json={"statement": "x" * 201}).status_code == 422


# 6
def test_model_request_has_no_age_sex_location_or_persona(diane_client, fake_model, database_url):
    fake_model._queue.append(TWO)
    submit(diane_client, DIANE_ID, your_week=week(TEXT))
    with psycopg.connect(database_url) as conn:
        (recorded,) = conn.execute(
            "select request from ai_suggestions where member_id = %s and kind = 'heard_extraction'", (DIANE_ID,)
        ).fetchone()
    assert recorded["messages"] == fake_model.requests[0]["messages"]
    sent = json.dumps(recorded).lower()
    for key in ("age", "sex", "gender", "birthday", "location", "persona", "display_name", "diane"):
        assert f'"{key}"' not in sent and f"{key}:" not in sent, key
    assert "diane" not in sent
    assert TEXT.lower() in sent


# 7
def test_priorities_must_order_all_four_strands(diane_client):
    url = f"/api/members/{DIANE_ID}/priorities"
    for bad in (["move", "mend", "mind"], ["move", "mend", "mind", "mind"], ["move", "mend", "mind", "fuel"], None):
        r = diane_client.put(url, json={"priorities": bad})
        assert r.status_code == 422 and r.json()["errors"][0]["field"] == "priorities"
    r = diane_client.put(url, json={"priorities": ["mend", "move", "maint", "mind"]})
    assert r.status_code == 200 and r.json()["priorities"] == ["mend", "move", "maint", "mind"]
    confirmed = diane_client.get(f"/api/members/{DIANE_ID}/focus").json()["confirmed"]
    assert confirmed["priorities"] == ["mend", "move", "maint", "mind"]


# 8
def test_jordan_gets_403_and_amisha_404_on_diane_candidates(diane_client, jordan_client, amisha_client, fake_model):
    fake_model._queue.append(TWO)
    item = submit(diane_client, DIANE_ID, your_week=week(TEXT)).json()["heard"]["candidates"][0]
    assert jordan_client.post(heard_url(DIANE_ID, item["id"], "confirm")).status_code == 403
    assert jordan_client.patch(heard_url(DIANE_ID, item["id"]), json={"statement": "x"}).status_code == 403
    assert jordan_client.post(heard_url(DIANE_ID, item["id"], "remove")).status_code == 403
    assert jordan_client.put(f"/api/members/{DIANE_ID}/priorities",
                             json={"priorities": ["move", "mend", "mind", "maint"]}).status_code == 403
    assert jordan_client.put(f"/api/members/{DIANE_ID}/focus", json={"focus": ["move"]}).status_code == 403
    assert amisha_client.post(heard_url(DIANE_ID, item["id"], "confirm")).status_code == 404
    assert amisha_client.get(heard_url(DIANE_ID)).status_code == 404
    assert amisha_client.get(f"/api/members/{DIANE_ID}/focus").status_code == 404
    assert jordan_client.get(heard_url(DIANE_ID)).status_code == 200
    assert diane_client.get(heard_url(DIANE_ID)).json()["items"][0]["status"] == "candidate"


def test_another_members_candidate_is_404_under_her_own_url(diane_client, make_member, fake_model):
    member_id, client = make_member("member")
    fake_model._queue.append(TWO)
    theirs = submit(client, member_id, your_week=week(TEXT)).json()["heard"]["candidates"][0]
    assert diane_client.post(heard_url(DIANE_ID, theirs["id"], "confirm")).status_code == 404


# 9
def test_suggested_focus_from_dianes_fixture_scores(diane_client):
    # Diane's seeded scores: move 40, mend 31, mind 54, maint 48; goals strength (move), sleep (maint),
    # health (mend). Targets: move max(52, 85) = 85 (gap 45); mend max(43, 85) = 85 (gap 54);
    # mind max(66, 75) = 75 (gap 21); maint max(60, 85) = 85 (gap 37). Largest gaps: mend, move.
    body = diane_client.get(f"/api/members/{DIANE_ID}/focus").json()
    assert body["suggested"] == [
        {"strand": "mend", "score": 31, "target": 85, "gap": 54, "goal": {"id": "health", "label": "Overall health & longevity"}},
        {"strand": "move", "score": 40, "target": 85, "gap": 45, "goal": {"id": "strength", "label": "Build strength"}},
    ]
    assert body["confirmed"] == {"priorities": None, "focus": None, "updated_at": None}


def test_focus_is_stored_only_when_she_confirms_and_can_differ(diane_client):
    url = f"/api/members/{DIANE_ID}/focus"
    assert diane_client.put(url, json={"focus": ["mind", "mind"]}).status_code == 422
    r = diane_client.put(url, json={"focus": ["mind", "maint"]})
    assert r.status_code == 200 and r.json()["focus"] == ["mind", "maint"]
    body = diane_client.get(url).json()
    assert body["confirmed"]["focus"] == ["mind", "maint"]
    assert [s["strand"] for s in body["suggested"]] == ["mend", "move"]


def test_target_is_capped_at_95_and_ties_break_move_mend_mind_maint(make_member):
    from plait.assessment.focus import suggest, target
    assert target(90, True) == 95
    assert target(60, False) == 75 and target(70, False) == 82
    # equal gaps of 12 everywhere: Move then Mend
    assert [s["strand"] for s in suggest({"move": 80, "mend": 80, "mind": 80, "maint": 80}, [])] == ["move", "mend"]


# 10
def test_a_null_strand_is_never_suggested(make_member):
    member_id, client = make_member("member")
    answers = all_answers(wake=None, recov=None, mob=None, know=None)
    submit(client, member_id, answers=answers, goals=["pain", "health"])
    suggested = client.get(f"/api/members/{member_id}/focus").json()["suggested"]
    assert "mend" not in [s["strand"] for s in suggested] and len(suggested) == 2


def test_no_scores_means_no_suggestion(make_member):
    member_id, client = make_member("member")
    assert client.get(f"/api/members/{member_id}/focus").json()["suggested"] == []


# Resubmission
def test_resubmitting_keeps_confirmed_preferences_and_adds_new_candidates(diane_client, fake_model):
    fake_model._queue.append(TWO)
    dislike, _ = submit(diane_client, DIANE_ID, your_week=week(TEXT)).json()["heard"]["candidates"]
    diane_client.post(heard_url(DIANE_ID, dislike["id"], "confirm"))
    fake_model._queue.append({"candidates": [cand("support_preference", "Wants a training partner", "a training partner")]})
    r = submit(diane_client, DIANE_ID, kind="check_in", your_week=week("I'd like a training partner"))
    assert [c["category"] for c in r.json()["heard"]["candidates"]] == ["support_preference"]
    assert [p["key"] for p in heard_prefs(diane_client, DIANE_ID)] == ["activity_dislike"]
    statuses = {i["category"]: i["status"] for i in diane_client.get(heard_url(DIANE_ID)).json()["items"]}
    assert statuses == {"activity_dislike": "confirmed", "schedule_preference": "candidate",
                        "support_preference": "candidate"}


def test_tell_me_more_never_changes_the_scores(make_member, fake_model):
    member_id, client = make_member("member")
    fake_model._queue.extend([TWO, {"candidates": []}])
    empty = submit(client, member_id, your_week=week(None)).json()["scores"]
    some = submit(client, member_id, kind="check_in", your_week=week(TEXT)).json()["scores"]
    other = submit(client, member_id, kind="check_in",
                   your_week=week("I love running and want to train hard every day")).json()["scores"]
    for s in (some, other):
        assert s["strands"] == empty["strands"]
        assert (s["overall"], s["connection"]) == (empty["overall"], empty["connection"])
