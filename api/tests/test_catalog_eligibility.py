"""B3 (#8): the catalog and deterministic eligibility, including pain."""
import copy

import psycopg
import pytest

from plait.catalog import catalog
from plait.catalog.data import CATALOG, DEMO_INSTRUCTIONS, MENU, SIMULATED
from plait.seed import DIANE_ID
from tests.test_assessment_logic import all_answers, submission

pytestmark = pytest.mark.usefixtures("diane_as_seeded")

CLINICAL = {"im_shot", "iv_therapy", "hbot", "dexa", "pnoe"}


def submit(client, member_id, kind="intake", **overrides):
    r = client.post(f"/api/members/{member_id}/assessments", json={"kind": kind, **submission(**overrides)})
    assert r.status_code == 201, r.text
    return r.json()


def week(**changes):
    return submission()["your_week"] | changes


def eligibility(client, member_id):
    r = client.get(f"/api/members/{member_id}/eligibility")
    assert r.status_code == 200
    return r.json()


def ids(entries):
    return sorted(e["activity"]["id"] for e in entries)


def failed(body, activity_id):
    return next(e["failed"] for e in body["excluded"] if e["activity"]["id"] == activity_id)


def member_with(make_member, **week_changes):
    member_id, client = make_member("member")
    submit(client, member_id, your_week=week(**week_changes))
    return member_id, client


# 1 (tracer)
def test_dianes_fixture_gives_the_known_eligible_set(diane_client):
    # Diane: 45 min, club + home, dumbbells + yoga mat, $100-300, no pain, Mend add-on.
    # Out: the 60-minute sessions (too long) and the two outdoor activities (no outdoors).
    body = eligibility(diane_client, DIANE_ID)
    assert body["status"] == "ok"
    assert ids(body["eligible"]) == sorted([
        "compression", "engine_class", "flow_breathwork", "flow_meditation", "flow_mobility", "goal_setting",
        "habit_affirmation", "habit_protein", "habit_sleep", "habit_water", "home_bodyweight",
        "home_dumbbell_circuit", "home_mobility", "lifestyle_coaching", "nutrition_coaching", "red_light_bed",
        "red_light_panels", "sauna_cold",
    ])
    assert {e["activity"]["id"]: e["failed"] for e in body["excluded"]} == {
        "acupuncture": ["duration_exceeds_time"], "massage": ["duration_exceeds_time"],
        "mindset_course": ["duration_exceeds_time"], "mindset_workshop": ["duration_exceeds_time"],
        "personal_coaching": ["duration_exceeds_time"], "strength_class": ["duration_exceeds_time"],
        "outdoor_walk": ["location_unavailable"], "run_club": ["location_unavailable"],
    }
    first = body["eligible"][0]
    assert set(first["matched"]) == {"fits_time", "within_budget", "location_available", "equipment_available",
                                     "not_disliked", "pain_ok"}


def test_eligibility_needs_an_assessment(make_member):
    member_id, client = make_member("member")
    assert eligibility(client, member_id) == {"status": "assessment_required", "eligible": [], "excluded": []}


# 2: each rule on its own
def test_duration_exceeds_time(make_member):
    member_id, client = member_with(make_member, minutes_per_session=20)
    assert failed(eligibility(client, member_id), "engine_class") == ["duration_exceeds_time"]


def test_over_budget(make_member):
    member_id, client = member_with(make_member, minutes_per_session=60, monthly_budget="under_100")
    assert failed(eligibility(client, member_id), "acupuncture") == ["over_budget"]


def test_included_and_free_items_pass_any_budget(make_member):
    member_id, client = member_with(make_member, minutes_per_session=60, monthly_budget="included_only")
    body = eligibility(client, member_id)
    assert {"strength_class", "mindset_workshop", "compression"} <= set(ids(body["eligible"]))
    assert failed(body, "nutrition_coaching") == ["over_budget"]


def test_location_unavailable(make_member):
    member_id, client = member_with(make_member, locations=["club"])
    assert failed(eligibility(client, member_id), "run_club") == ["location_unavailable"]


def test_equipment_missing_applies_to_home_activities_only(make_member):
    member_id, client = member_with(make_member, locations=["club", "home"], home_equipment=[])
    body = eligibility(client, member_id)
    assert failed(body, "home_dumbbell_circuit") == ["equipment_missing"]
    assert failed(body, "home_mobility") == ["equipment_missing"]
    assert "engine_class" in ids(body["eligible"])  # club equipment is assumed available


# 3
def test_moderate_pain_excludes_every_hard_activity(make_member):
    member_id, client = make_member("member")
    submit(client, member_id, answers=all_answers(pain="moderate"), pain_note="Sore lower back",
           your_week=week(minutes_per_session=90))
    body = eligibility(client, member_id)
    hard = {i["id"] for i in CATALOG if i["difficulty"] == "hard" and i.get("proposable", True)}
    assert hard == {"strength_class", "engine_class"}
    for activity_id in hard:
        assert failed(body, activity_id) == ["pain_moderate_difficulty"]
    assert not hard & set(ids(body["eligible"]))


def test_significant_pain_needs_the_weaver(make_member):
    member_id, client = make_member("member")
    submit(client, member_id, answers=all_answers(pain="significant"), pain_note="Knee")
    body = eligibility(client, member_id)
    assert body["status"] == "weaver_required" and body["eligible"] == []


# 4
def test_confirmed_running_dislike_excludes_running(make_member, fake_model):
    member_id, client = make_member("member")
    fake_model._queue.append({"candidates": [{"category": "activity_dislike", "statement": "Doesn't want running",
                                              "quote": "I hate running", "field": "tell_me_more"}]})
    item = submit(client, member_id, your_week=week(locations=["club", "outdoors"],
                                                   tell_me_more="I hate running"))["heard"]["candidates"][0]
    assert "run_club" in ids(eligibility(client, member_id)["eligible"])  # unconfirmed: changes nothing
    client.post(f"/api/members/{member_id}/heard/{item['id']}/confirm")
    body = eligibility(client, member_id)
    assert failed(body, "run_club") == ["disliked"]
    assert "outdoor_walk" in ids(body["eligible"])


# 5
def test_observations_never_change_eligibility(diane_client, database_url):
    before = eligibility(diane_client, DIANE_ID)
    with psycopg.connect(database_url) as conn:
        doc = conn.execute(
            "insert into documents (owner_id, original_filename, media_type, size_bytes, sha256, storage_key, state)"
            " values (%s, 'dexa.png', 'image/png', 1, 'x', 'b3-eligibility-storage-key-71aa', 'added') returning id",
            (DIANE_ID,)).fetchone()[0]
        cand = conn.execute(
            "insert into measurement_candidates (document_id, page, line_position, metric_id, document_label,"
            " source_text, extraction_method, review_status) values (%s, 1, 0, 'lean_mass', 'Lean mass',"
            " 'Lean mass 98.6 lb', 'fixture', 'accepted') returning id", (doc,)).fetchone()[0]
        obs = conn.execute(
            "insert into observations (member_id, candidate_id, metric_id, value, unit, aggregation, document_label,"
            " document_id, page, source_text, extraction_method, confirmed_by) values (%s, %s, 'lean_mass', 98.6,"
            " 'lb', 'scan_result', 'Lean mass', %s, 1, 'x', 'fixture', %s) returning id",
            (DIANE_ID, cand, doc, DIANE_ID)).fetchone()[0]
    try:
        assert eligibility(diane_client, DIANE_ID) == before
    finally:
        with psycopg.connect(database_url) as conn:
            conn.execute("delete from observations where id = %s", (obs,))
            conn.execute("delete from documents where id = %s", (doc,))


# 6
@pytest.mark.parametrize("change, message", [
    ({"easier_alternative": "flow_breathwork"}, "different strand"),
    ({"easier_alternative": "engine_class"}, "not easier"),
    ({"easier_alternative": "no_such_activity"}, "not in the catalog"),
])
def test_seeding_fails_naming_the_activity(database_url, change, message):
    bad = copy.deepcopy(CATALOG)
    next(i for i in bad if i["id"] == "strength_class").update(change)
    with psycopg.connect(database_url) as conn:
        before = conn.execute("select data from activities where id = 'strength_class'").fetchone()[0]
        with pytest.raises(catalog.CatalogError, match=f"strength_class: .*{message}"):
            catalog.seed(conn, bad)
        assert conn.execute("select data from activities where id = 'strength_class'").fetchone()[0] == before


def test_shipped_catalog_is_valid():
    catalog.validate(CATALOG)


# 7
def test_every_at_plait_time_and_capacity_is_labeled_simulated(diane_client):
    activities = diane_client.get("/api/catalog").json()["activities"]
    at_plait = [a for a in activities if a["where"] == "at_plait" and a["proposable"]]
    assert at_plait
    for a in at_plait:
        assert a["availability"]["label"] == SIMULATED, a["id"]
        assert a["availability"]["times"], a["id"]
    strength = next(a for a in activities if a["id"] == "strength_class")
    assert strength["availability"]["capacity"] == 18 and strength["room"] == "Strength Room"
    assert strength["provenance"]["pricing"] == MENU
    assert strength["provenance"]["instructions"] == DEMO_INSTRUCTIONS


def test_catalog_matches_the_plait_menu(diane_client):
    by_id = {a["id"]: a for a in diane_client.get("/api/catalog").json()["activities"]}
    assert [(by_id[i]["duration_minutes"], by_id[i]["availability"]["capacity"]) for i in
            ("strength_class", "engine_class", "flow_breathwork", "flow_meditation", "flow_mobility")] == [
        (60, 18), (45, 22), (30, 14), (30, 14), (45, 14)]
    assert by_id["run_club"]["location"] == "outdoors" and by_id["run_club"]["where"] == "outdoors"
    assert by_id["acupuncture"]["cost"] == {"type": "credits", "credits": 12}
    assert by_id["acupuncture"]["list_price_usd"] == 120
    assert by_id["massage"]["cost"] == {"type": "add_on_allowance", "add_on": "mend", "units": 2, "credits": 14}
    assert by_id["mindset_workshop"]["cost"] == {"type": "free"}
    for habit in ("habit_sleep", "habit_water", "habit_protein", "habit_affirmation"):
        assert by_id[habit]["where"] == "on_your_own"
    for a in by_id.values():
        if a["proposable"] and a["difficulty"] != "easy":
            assert by_id[a["easier_alternative"]]["strand"] == a["strand"]
        assert a["instructions"] or not a["proposable"]


# 8
def test_clinical_services_never_appear_in_eligibility(diane_client, make_member):
    member_id, client = member_with(make_member, minutes_per_session=180, locations=["club", "home", "outdoors"],
                                    monthly_budget="300_plus")
    for c, mid in ((diane_client, DIANE_ID), (client, member_id)):
        body = eligibility(c, mid)
        assert not CLINICAL & set(ids(body["eligible"]) + ids(body["excluded"]))
    catalog_ids = {a["id"]: a["proposable"] for a in diane_client.get("/api/catalog").json()["activities"]}
    assert all(catalog_ids[i] is False for i in CLINICAL)


# 9
@pytest.mark.parametrize("budget, eligible", [("under_100", False), ("100_300", True)])
def test_acupuncture_120_dollars_against_the_budget(make_member, budget, eligible):
    member_id, client = member_with(make_member, minutes_per_session=60, monthly_budget=budget)
    body = eligibility(client, member_id)
    assert ("acupuncture" in ids(body["eligible"])) is eligible
    if not eligible:
        assert failed(body, "acupuncture") == ["over_budget"]


# 10
def test_red_light_bed_is_included_only_with_the_mend_add_on(make_member):
    member_id, client = member_with(make_member, monthly_budget="100_300")

    def bed():
        return next(e["cost"] for e in eligibility(client, member_id)["eligible"]
                    if e["activity"]["id"] == "red_light_bed")

    assert bed() == {"type": "credits", "monthly_usd": 40, "credits": 4}
    r = client.put(f"/api/members/{member_id}/add-ons", json={"add_ons": ["mend"]})
    assert r.status_code == 200 and r.json()["add_ons"] == ["mend"]
    assert bed() == {"type": "included_with_add_on", "add_on": "mend", "monthly_usd": 0, "credits": None}


def test_dianes_add_ons_are_seeded_and_editable(diane_client):
    assert diane_client.get(f"/api/members/{DIANE_ID}/add-ons").json()["add_ons"] == ["mend"]
    assert diane_client.put(f"/api/members/{DIANE_ID}/add-ons", json={"add_ons": ["gold"]}).status_code == 422
    assert diane_client.put(f"/api/members/{DIANE_ID}/add-ons", json={"add_ons": []}).json()["add_ons"] == []


# Access
def test_eligibility_access(jordan_client, amisha_client):
    assert jordan_client.get(f"/api/members/{DIANE_ID}/eligibility").status_code == 200
    assert amisha_client.get(f"/api/members/{DIANE_ID}/eligibility").status_code == 404
    assert jordan_client.put(f"/api/members/{DIANE_ID}/add-ons", json={"add_ons": []}).status_code == 403
    assert amisha_client.get(f"/api/members/{DIANE_ID}/add-ons").status_code == 404
