"""B1 (#4): question set, submission validation and the deterministic self-reported score.

Pure-module tests. The HTTP, storage, versioning and access-control criteria wait for F0.
"""
import pytest

from plait.assessment import (
    SELF_REPORT_LABEL,
    pain_flag,
    question_set,
    score,
    validate_submission,
)


def all_answers(**overrides):
    """A complete, valid set of answers; overrides replace individual answers."""
    answers = {
        "days": "three_four", "strength": 4, "cardio": 3, "pain": "no",
        "wake": 2, "recov": "rarely", "mob": "some_effort", "know": 2,
        "stress": 4, "hard": "negative_self_talk", "practice": "no", "conf": 4,
        "sleep": "six_seven", "nutri": 3, "water": "oz_32_64", "routine": 2, "energy": 3, "social": 3,
    }
    answers.update(overrides)
    return answers


def submission(**overrides):
    sub = {
        "answers": all_answers(),
        "pain_note": None,
        "goals": ["strength", "sleep"],
        "goal_details": {},
        "why": {"tags": ["Stay healthy as I age"], "text": None},
        "your_week": {
            "minutes_per_session": 45, "sessions_per_week": 3, "locations": ["club"],
            "home_equipment": [], "monthly_budget": "under_100", "preferred_support": "with_weaver",
            "cycle_tracking": False, "tell_me_more": None,
        },
    }
    sub.update(overrides)
    return sub


def fields(errors):
    return [e["field"] for e in errors]


# --- Question set -----------------------------------------------------------

def test_question_set_has_18_questions_split_4_4_4_6():  # TDD 1 (tracer)
    qs = question_set()["questions"]
    assert len(qs) == 18
    counts = {s: sum(q["strand"] == s for q in qs) for s in ("move", "mend", "mind", "maint")}
    assert counts == {"move": 4, "mend": 4, "mind": 4, "maint": 6}


def test_question_ids_match_the_prototype_in_order():
    ids = [q["id"] for q in question_set()["questions"]]
    assert ids == ["days", "strength", "cardio", "pain", "wake", "recov", "mob", "know", "stress",
                   "hard", "practice", "conf", "sleep", "nutri", "water", "routine", "energy", "social"]


def test_each_question_has_prompt_type_and_options_or_scale_labels():
    for q in question_set()["questions"]:
        assert q["prompt"] and q["type"] in ("choice", "scale")
        if q["type"] == "choice":
            assert q["options"] and all(o["id"] and o["label"] for o in q["options"])
        else:
            assert q["scale"]["low_label"] and q["scale"]["high_label"]
        assert "helper" in q


def test_question_text_matches_the_team_assessment():
    qs = {q["id"]: q for q in question_set()["questions"]}
    assert qs["cardio"]["helper"] == "Could you hold a conversation during a 30-minute jog or row?"
    assert [o["label"] for o in qs["hard"]["options"]] == [
        "I back off or stop", "I push through, but my self-talk turns negative",
        "I stay present and adjust", "I lean in — I like the challenge"]
    assert qs["pain"]["follow_up"]["label"] == "Tell us more about your limitation"
    assert qs["social"]["scale"] == {"low_label": "Isolated", "high_label": "Very connected"}


def test_goals_are_11_with_prototype_ids_and_strands():
    goals = question_set()["goals"]
    assert goals["min"] == 2 and goals["max"] == 4
    assert [(g["id"], g["strand"]) for g in goals["options"]] == [
        ("strength", "move"), ("community", "maint"), ("fat", "maint"), ("sleep", "maint"),
        ("stress", "mind"), ("nutrition", "maint"), ("race", "move"), ("pain", "mend"),
        ("event", "move"), ("health", "mend"), ("other", "mind")]
    labels = {g["id"]: g["label"] for g in goals["options"]}
    assert labels["event"] == "Get ready for an event (wedding, birthday…)"


def test_why_has_9_options_in_team_order_plus_free_text():
    why = question_set()["why"]
    assert len(why["options"]) == 9
    assert why["options"][0] == "Keep up with my kids"
    assert why["options"][-1] == "Be part of a community"
    assert why["free_text"] is True and why["optional"] is True


def test_your_week_step_fields():
    week = question_set()["your_week"]
    assert week["minutes_per_session"] == {"min": 10, "max": 180}
    assert week["sessions_per_week"] == {"min": 1, "max": 7}
    assert week["locations"] == ["club", "home", "outdoors"]
    assert week["monthly_budget"] == ["included_only", "under_100", "100_300", "300_plus"]
    assert week["preferred_support"] == ["on_my_own", "with_weaver", "with_group", "mix"]
    assert week["cycle_tracking"] == {"default": False}
    assert week["tell_me_more"] == {"max_length": 2000}
    assert week["home_equipment"]


# --- Validation -------------------------------------------------------------

def test_a_valid_submission_has_no_errors():
    assert validate_submission(submission()) == []


def test_questions_may_be_left_unanswered():
    answers = all_answers(days=None)
    del answers["strength"]
    assert validate_submission(submission(answers=answers)) == []


@pytest.mark.parametrize("value", [0, 6, 2.5, True, "3"])
def test_scale_answer_outside_1_to_5_names_the_field(value):
    assert fields(validate_submission(submission(answers=all_answers(stress=value)))) == ["answers.stress"]


def test_choice_not_in_the_listed_options_names_the_field():
    assert fields(validate_submission(submission(answers=all_answers(days="six_plus")))) == ["answers.days"]


def test_unknown_question_names_the_field():
    assert fields(validate_submission(submission(answers=all_answers(mood=3)))) == ["answers.mood"]


@pytest.mark.parametrize("goals", [["strength"], ["strength", "fat", "sleep", "stress", "health"]])
def test_fewer_than_2_or_more_than_4_goals(goals):  # TDD 7
    assert fields(validate_submission(submission(goals=goals))) == ["goals"]


def test_unknown_or_duplicate_goal():
    assert fields(validate_submission(submission(goals=["strength", "flying"]))) == ["goals"]
    assert fields(validate_submission(submission(goals=["strength", "strength"]))) == ["goals"]


def test_race_goal_needs_a_date_or_date_unknown():  # TDD 7
    assert fields(validate_submission(submission(goals=["race", "sleep"]))) == ["goal_details.race_date"]
    ok_date = submission(goals=["race", "sleep"], goal_details={"race_date": "2027-04-17"})
    ok_unknown = submission(goals=["race", "sleep"], goal_details={"race_date_unknown": True})
    assert validate_submission(ok_date) == [] and validate_submission(ok_unknown) == []


def test_event_goal_needs_a_valid_date():
    assert fields(validate_submission(submission(goals=["event", "sleep"]))) == ["goal_details.event_date"]
    bad = submission(goals=["event", "sleep"], goal_details={"event_date": "April 17"})
    assert fields(validate_submission(bad)) == ["goal_details.event_date"]


def test_something_else_goal_needs_text():
    assert fields(validate_submission(submission(goals=["other", "sleep"]))) == ["goal_details.other_text"]
    blank = submission(goals=["other", "sleep"], goal_details={"other_text": "  "})
    assert fields(validate_submission(blank)) == ["goal_details.other_text"]


def test_why_tags_must_be_listed_options():
    sub = submission(why={"tags": ["Win the lottery"], "text": None})
    assert fields(validate_submission(sub)) == ["why.tags"]


@pytest.mark.parametrize("field,value", [
    ("minutes_per_session", 200),  # TDD 7
    ("minutes_per_session", 5),
    ("sessions_per_week", 0),
    ("sessions_per_week", 8),
    ("locations", []),
    ("locations", ["gym"]),
    ("home_equipment", ["spaceship"]),
    ("monthly_budget", "lots"),
    ("preferred_support", "alone"),
    ("cycle_tracking", "yes"),
    ("tell_me_more", "x" * 2001),
])
def test_your_week_field_out_of_range(field, value):
    sub = submission()
    sub["your_week"][field] = value
    assert fields(validate_submission(sub)) == [f"your_week.{field}"]


def test_cycle_tracking_defaults_to_no_and_tell_me_more_is_optional():
    sub = submission()
    del sub["your_week"]["cycle_tracking"]
    del sub["your_week"]["tell_me_more"]
    assert validate_submission(sub) == []


# --- Scoring ----------------------------------------------------------------

def test_scale_maps_to_answer_minus_1_times_25():
    s = score({"strength": 1, "cardio": 5})
    assert s["strands"]["move"] == 50


def test_prototype_choice_values():  # TDD 11
    assert score({"days": "three_four"})["strands"]["move"] == 80
    assert score({"sleep": "seven_eight"})["strands"]["maint"] == 85
    expected = {
        "days": [10, 45, 80, 95], "recov": [15, 45, 75, 95], "mob": [90, 60, 30],
        "hard": [30, 55, 85, 90], "practice": [20, 55, 90], "sleep": [20, 55, 85, 95],
        "water": [25, 60, 85, 95],
    }
    qs = {q["id"]: q for q in question_set()["questions"]}
    strand = {q["id"]: q["strand"] for q in qs.values()}
    for qid, values in expected.items():
        got = [score({qid: o["id"]})["strands"][strand[qid]] for o in qs[qid]["options"]]
        assert got == values, qid


def test_stress_is_reverse_scored():  # TDD 3
    assert score({"stress": 5})["strands"]["mind"] == 0
    assert score({"stress": 1})["strands"]["mind"] == 100


def test_pain_is_never_scored():  # TDD 4
    no_pain = score(all_answers(pain="no"))
    significant = score(all_answers(pain="significant"))
    assert no_pain == significant
    assert score({"pain": "significant"})["strands"]["move"] is None


def test_pain_flag_records_level_and_description():  # TDD 4
    assert pain_flag(submission()) is None
    sub = submission(answers=all_answers(pain="significant"), pain_note="Left knee since March")
    assert pain_flag(sub) == {"level": "significant", "description": "Left knee since March"}


def test_unanswered_strand_is_null_and_so_is_overall():  # TDD 5
    answers = all_answers(wake=None, recov=None, mob=None, know=None)
    s = score(answers)
    assert s["strands"]["mend"] is None
    assert s["overall"] is None
    assert s["strands"]["move"] is not None


def test_unanswered_strand_is_null_not_60():  # TDD 13
    assert score({})["strands"] == {"move": None, "mend": None, "mind": None, "maint": None}


def test_strand_mean_rounds_half_up():  # TDD 6
    assert score({"strength": 3, "cardio": 4})["strands"]["move"] == 63  # (50 + 75) / 2 = 62.5


def test_overall_is_mean_of_the_four_strand_scores_rounded_half_up():
    s = score(all_answers())
    st = s["strands"]
    # Hand-calculated from all_answers():
    # move  = days 80, strength 75, cardio 50          -> 68.33 -> 68
    # mend  = wake 25, recov 15, mob 60, know 25       -> 31.25 -> 31
    # mind  = stress 25 (rev), hard 55, practice 20, conf 75 -> 43.75 -> 44
    # maint = sleep 55, nutri 50, water 60, routine 25, energy 50, social 50 -> 48.33 -> 48
    assert st == {"move": 68, "mend": 31, "mind": 44, "maint": 48}
    assert s["overall"] == 48  # (68 + 31 + 44 + 48) / 4 = 47.75 -> 48


def test_connection_is_returned_separately_and_counts_toward_maintain():  # TDD 12
    s = score({"social": 4})
    assert s["connection"] == 75
    assert s["strands"]["maint"] == 75
    assert score({})["connection"] is None


def test_score_is_labeled_self_reported():
    s = score(all_answers())
    assert s["source"] == "self_report"
    assert s["label"] == SELF_REPORT_LABEL == "Self-reported starting score"
