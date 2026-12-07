"""B1 (#4) through the HTTP API: question set, submission, versions, scores, pain, preferences, access."""
import psycopg

from plait.seed import DIANE_ID, seed
from tests.test_assessment_logic import submission

QUESTIONS = "/api/assessment/questions"


def assessments(member_id):
    return f"/api/members/{member_id}/assessments"


def submit(client, member_id, kind="intake", **overrides):
    return client.post(assessments(member_id), json={"kind": kind, **submission(**overrides)})


# --- Question set -----------------------------------------------------------

def test_question_set_endpoint_returns_18_questions_4_4_4_6(diane_client):  # TDD 1
    r = diane_client.get(QUESTIONS)
    assert r.status_code == 200
    qs = r.json()["questions"]
    assert [sum(q["strand"] == s for q in qs) for s in ("move", "mend", "mind", "maint")] == [4, 4, 4, 6]
    assert len(r.json()["goals"]["options"]) == 11
    assert len(r.json()["why"]["options"]) == 9
    assert r.json()["your_week"]["minutes_per_session"] == {"min": 10, "max": 180}


def test_question_set_never_exposes_option_scores(diane_client):
    for q in diane_client.get(QUESTIONS).json()["questions"]:
        for o in q.get("options", []):
            assert set(o) == {"id", "label"}


def test_question_set_needs_sign_in(anon_client):
    assert anon_client.get(QUESTIONS).status_code == 401


# --- Submission and scores --------------------------------------------------

def test_submit_returns_201_with_hand_calculated_scores(make_member):  # TDD 2
    member_id, client = make_member("member")
    r = submit(client, member_id)
    assert r.status_code == 201
    body = r.json()
    assert body["version"] == 1 and body["kind"] == "intake" and body["submitted_at"]
    s = body["scores"]
    assert s["strands"] == {"move": 68, "mend": 31, "mind": 44, "maint": 48}
    assert s["overall"] == 48 and s["connection"] == 50
    assert s["source"] == "self_report" and s["label"] == "Self-reported starting score"
    assert s["version"] == 1 and s["computed_at"]


def test_scores_endpoint_returns_latest_scores(make_member):
    member_id, client = make_member("member")
    submit(client, member_id)
    r = client.get(f"/api/members/{member_id}/scores")
    assert r.status_code == 200
    assert r.json()["strands"]["move"] == 68
    assert r.headers["X-Plait-Demo-Data"] == "synthetic"


def test_scores_are_null_before_any_assessment(make_member):
    member_id, client = make_member("member")
    assert client.get(f"/api/members/{member_id}/scores").json() is None


def test_pain_changes_no_score_and_is_stored(make_member):  # TDD 4
    member_id, client = make_member("member")
    from tests.test_assessment_logic import all_answers
    no_pain = submit(client, member_id).json()["scores"]
    pain = submit(client, member_id, answers=all_answers(pain="significant"),
                  pain_note="Left knee, worse on stairs").json()
    assert pain["scores"]["strands"] == no_pain["strands"] and pain["scores"]["overall"] == no_pain["overall"]
    assert pain["pain"] == {"level": "significant", "description": "Left knee, worse on stairs"}
    latest = client.get(f"/api/members/{member_id}/assessment").json()
    assert latest["pain"] == {"level": "significant", "description": "Left knee, worse on stairs"}


def test_unanswered_strand_is_null_in_the_api(make_member):  # TDD 5
    from tests.test_assessment_logic import all_answers
    member_id, client = make_member("member")
    answers = all_answers(wake=None, recov=None, mob=None, know=None)
    s = submit(client, member_id, answers=answers).json()["scores"]
    assert s["strands"]["mend"] is None and s["overall"] is None


def test_unanswered_questions_are_stored_as_null(make_member):
    from tests.test_assessment_logic import all_answers
    member_id, client = make_member("member")
    answers = all_answers()
    del answers["cardio"]
    submit(client, member_id, answers=answers)
    stored = client.get(f"/api/members/{member_id}/assessment").json()["answers"]
    assert len(stored) == 18 and stored["cardio"] is None


# --- Validation -------------------------------------------------------------

def _errors(r):
    assert r.status_code == 422
    return [e["field"] for e in r.json()["errors"]]


def test_validation_failures_return_422_naming_the_field(make_member):  # TDD 7
    member_id, client = make_member("member")
    assert _errors(submit(client, member_id, goals=["strength"])) == ["goals"]
    assert _errors(submit(client, member_id, goals=["strength", "fat", "sleep", "stress", "health"])) == ["goals"]
    assert _errors(submit(client, member_id, goals=["race", "sleep"])) == ["goal_details.race_date"]
    week = submission()["your_week"] | {"minutes_per_session": 200}
    assert _errors(submit(client, member_id, your_week=week)) == ["your_week.minutes_per_session"]
    assert client.get(f"/api/members/{member_id}/assessments").json()["versions"] == []


def test_unknown_kind_is_422(make_member):
    member_id, client = make_member("member")
    assert _errors(submit(client, member_id, kind="retake")) == ["kind"]


# --- Versions ---------------------------------------------------------------

def test_check_in_creates_version_2_and_keeps_version_1(make_member):  # TDD 8
    member_id, client = make_member("member")
    submit(client, member_id, kind="intake")
    r = submit(client, member_id, kind="check_in")
    assert r.status_code == 201 and r.json()["version"] == 2
    versions = client.get(f"/api/members/{member_id}/assessments").json()["versions"]
    assert [(v["version"], v["kind"]) for v in versions] == [(1, "intake"), (2, "check_in")]
    assert all(v["submitted_at"] for v in versions)


# --- "Your week" preferences ------------------------------------------------

def test_your_week_is_stored_as_confirmed_assessment_preferences(make_member):
    member_id, client = make_member("member")
    submit(client, member_id)
    prefs = client.get(f"/api/members/{member_id}/preferences").json()["preferences"]
    by_key = {p["key"]: p for p in prefs}
    assert by_key["minutes_per_session"]["value"] == 45
    assert by_key["locations"]["value"] == ["club"]
    assert by_key["cycle_tracking"]["value"] is False
    assert all(p["status"] == "confirmed" and p["source"] == "assessment" for p in prefs)


def test_preferences_follow_the_latest_submission(make_member):
    member_id, client = make_member("member")
    submit(client, member_id)
    week = submission()["your_week"] | {"sessions_per_week": 5}
    submit(client, member_id, kind="check_in", your_week=week)
    prefs = client.get(f"/api/members/{member_id}/preferences").json()["preferences"]
    assert [p["value"] for p in prefs if p["key"] == "sessions_per_week"] == [5]


# --- Seed -------------------------------------------------------------------

def test_diane_has_one_seeded_intake_even_after_seeding_twice(database_url, diane_client):  # TDD 9
    seed(database_url)
    seed(database_url)
    with psycopg.connect(database_url) as conn:
        n = conn.execute(
            "select count(*) from assessment_responses where member_id = %s and seed_source = 'demo_persona'",
            (DIANE_ID,),
        ).fetchone()[0]
    assert n == 1
    versions = diane_client.get(assessments(DIANE_ID)).json()["versions"]
    assert versions[0]["kind"] == "intake" and versions[0]["seed_source"] == "demo_persona"


def test_diane_seed_scores_are_self_reported(diane_client):
    s = diane_client.get(f"/api/members/{DIANE_ID}/scores").json()
    assert s["source"] == "self_report" and s["overall"] is not None


def test_sample_answers_come_from_dianes_persona_fixture(diane_client):
    r = diane_client.get("/api/assessment/sample")
    assert r.status_code == 200
    body = r.json()
    assert set(body["answers"]) == {q["id"] for q in diane_client.get(QUESTIONS).json()["questions"]}
    assert 2 <= len(body["goals"]) <= 4


def test_sample_answers_are_hidden_in_production(diane_client, monkeypatch):
    monkeypatch.setenv("PLAIT_ENV", "production")
    assert diane_client.get("/api/assessment/sample").status_code == 404


# --- Access -----------------------------------------------------------------

def test_jordan_reads_dianes_assessment_and_scores(jordan_client):  # TDD 10
    assert jordan_client.get(f"/api/members/{DIANE_ID}/assessment").status_code == 200
    assert jordan_client.get(f"/api/members/{DIANE_ID}/scores").status_code == 200
    assert jordan_client.get(assessments(DIANE_ID)).status_code == 200


def test_amisha_and_an_unassigned_weaver_get_404(amisha_client, make_member):  # TDD 10
    _, weaver = make_member("weaver")
    for client in (amisha_client, weaver):
        for path in (f"/api/members/{DIANE_ID}/assessment", f"/api/members/{DIANE_ID}/scores",
                     assessments(DIANE_ID), f"/api/members/{DIANE_ID}/preferences"):
            assert client.get(path).status_code == 404, path
        assert submit(client, DIANE_ID).status_code == 404


def test_assigned_weaver_cannot_submit_for_the_member(jordan_client):
    assert submit(jordan_client, DIANE_ID).status_code == 403


# --- Only submission writes scores -----------------------------------------

def test_only_assessment_submission_writes_scores(diane_client, database_url):
    def count():
        with psycopg.connect(database_url) as conn:
            return conn.execute("select count(*) from self_reported_scores").fetchone()[0]

    before = count()
    for path in (QUESTIONS, f"/api/members/{DIANE_ID}/assessment", f"/api/members/{DIANE_ID}/scores",
                 assessments(DIANE_ID), f"/api/members/{DIANE_ID}/preferences", "/api/assessment/sample",
                 "/api/me"):
        diane_client.get(path)
    assert count() == before
    submit(diane_client, DIANE_ID, kind="check_in")
    assert count() == before + 1


# --- No objective blend -----------------------------------------------------

def test_confirmed_dexa_observation_does_not_change_scores(make_member, database_url):  # TDD 13
    from tests.test_assessment_logic import all_answers
    member_id, client = make_member("member")
    answers = all_answers(wake=None, recov=None, mob=None, know=None)
    before = submit(client, member_id, answers=answers).json()["scores"]
    with psycopg.connect(database_url) as conn:
        doc = conn.execute(
            "insert into documents (owner_id, original_filename, media_type, size_bytes, sha256, "
            "storage_key, state) values (%s, 'dexa.png', 'image/png', 1, 'x', 'test-dexa-storage-key-9f2c', 'added') returning id",
            (member_id,),
        ).fetchone()[0]
        cand = conn.execute(
            "insert into measurement_candidates (document_id, page, line_position, metric_id, "
            "document_label, source_text, extraction_method, review_status) "
            "values (%s, 1, 0, 'lean_mass', 'Lean mass', 'Lean mass 98.6 lb', 'fixture', 'accepted') returning id",
            (doc,),
        ).fetchone()[0]
        conn.execute(
            "insert into observations (member_id, candidate_id, metric_id, value, unit, aggregation, "
            "document_label, document_id, page, source_text, extraction_method, confirmed_by) "
            "values (%s, %s, 'lean_mass', 98.6, 'lb', 'scan_result', 'Lean mass', %s, 1, 'x', 'fixture', %s)",
            (member_id, cand, doc, member_id),
        )
    after = submit(client, member_id, kind="check_in", answers=answers).json()["scores"]
    assert after["strands"] == before["strands"] and after["overall"] == before["overall"]
    assert after["strands"]["mend"] is None  # unanswered stays null, never a default of 60
