"""The PLAIT assessment as the team wrote it: 18 questions, goals, "your why" and "Your week".

Option `score` values are the prototype's per-option values (B1, #4). Pain options carry no score.
"""

STRANDS = ("move", "mend", "mind", "maint")


def _choice(qid, strand, prompt, options, helper=None, **extra):
    return {"id": qid, "strand": strand, "prompt": prompt, "type": "choice", "helper": helper,
            "options": [{"id": oid, "label": label, "score": s} for oid, label, s in options], **extra}


def _scale(qid, strand, prompt, low, high, helper=None, **extra):
    return {"id": qid, "strand": strand, "prompt": prompt, "type": "scale", "helper": helper,
            "scale": {"low_label": low, "high_label": high}, **extra}


QUESTIONS = [
    # MOVE
    _choice("days", "move", "How many days a week do you train right now?", [
        ("zero", "0 days", 10), ("one_two", "1–2 days", 45),
        ("three_four", "3–4 days", 80), ("five_plus", "5+ days", 95)]),
    _scale("strength", "move", "How familiar are you with strength training?", "Beginner", "Advanced",
           helper="Squat, press, deadlift, kettlebells"),
    _scale("cardio", "move", "How would you rate your aerobic fitness?", "Low", "Excellent",
           helper="Could you hold a conversation during a 30-minute jog or row?"),
    _choice("pain", "move", "Is any pain or injury limiting how you move?", [
        ("no", "No", None), ("minor", "Minor — I work around it", None),
        ("moderate", "Moderate — it changes my training", None),
        ("significant", "Significant — it stops me", None)],
        scored=False,
        follow_up={"shown_when": ["minor", "moderate", "significant"], "type": "text",
                   "label": "Tell us more about your limitation",
                   "placeholder": "Where is it, how long have you had it, what makes it worse, "
                                  "and is a doctor or physio treating it?"}),
    # MEND
    _scale("wake", "mend", "How recovered do you usually feel when you wake up?", "Exhausted", "Fully recharged"),
    _choice("recov", "mend", "How often do you use recovery practices?", [
        ("rarely", "Rarely or never", 15), ("monthly", "A few times a month", 45),
        ("weekly", "Weekly", 75), ("several_weekly", "Several times a week", 95)],
        helper="Sauna, cold plunge, mobility, massage, compression"),
    _choice("mob", "mend", "Can you sit in a deep squat comfortably for 30 seconds?", [
        ("easily", "Yes, easily", 90), ("some_effort", "With some effort", 60), ("not_really", "Not really", 30)]),
    _scale("know", "mend", "How confident are you that you know how to recover well?", "Not at all", "Very confident"),
    # MIND
    _scale("stress", "mind", "Over the past two weeks, how stressed have you felt?", "Calm", "Overwhelmed",
           reverse=True),
    _choice("hard", "mind", "When a workout gets hard, what usually happens?", [
        ("back_off", "I back off or stop", 30),
        ("negative_self_talk", "I push through, but my self-talk turns negative", 55),
        ("stay_present", "I stay present and adjust", 85),
        ("lean_in", "I lean in — I like the challenge", 90)]),
    _choice("practice", "mind", "Do you have a breathwork, meditation or journaling practice?", [
        ("no", "No", 20), ("occasionally", "Occasionally", 55), ("regularly", "Yes, regularly", 90)]),
    _scale("conf", "mind", "How confident are you that you will reach your goals?", "Doubtful", "Certain"),
    # MAINTAIN
    _choice("sleep", "maint", "How many hours do you sleep on a typical night?", [
        ("under_six", "Under 6", 20), ("six_seven", "6–7", 55),
        ("seven_eight", "7–8", 85), ("eight_plus", "8+", 95)]),
    _scale("nutri", "maint", "How well does your nutrition support your goals?", "Not at all", "Dialed in",
           helper="Protein, plants, consistency"),
    _choice("water", "maint", "How much water do you drink a day?", [
        ("under_32", "Less than 32 oz", 25), ("oz_32_64", "32–64 oz", 60),
        ("oz_64_100", "64–100 oz", 85), ("oz_100_plus", "100+ oz", 95)]),
    _scale("routine", "maint", "How consistent are your daily routines?", "Chaotic", "Very consistent",
           helper="Wake time, meals, movement, screens off"),
    _scale("energy", "maint", "How much energy do you have for training and daily life?",
           "Running on empty", "Energized and ready",
           helper="Think about how recovered you feel going into a workout, and whether you have "
                  "enough left to get through your day."),
    _scale("social", "maint", "How connected do you feel to people who support your health?",
           "Isolated", "Very connected", connection=True,
           helper="At PLAIT, we weave four strands of health together—Move, Mend, Mind, and Maintain—"
                  "to help you build strength, resilience, and lasting health."),
]

GOALS = [
    {"id": "strength", "label": "Build strength", "strand": "move"},
    {"id": "community", "label": "Connect with my community", "strand": "maint"},
    {"id": "fat", "label": "Lose fat", "strand": "maint"},
    {"id": "sleep", "label": "Better sleep", "strand": "maint"},
    {"id": "stress", "label": "Reduce stress", "strand": "mind"},
    {"id": "nutrition", "label": "Improve nutrition", "strand": "maint"},
    {"id": "race", "label": "Train for a race or competition", "strand": "move",
     "follow_up": {"field": "race_date", "type": "date", "label": "When is your race or competition?",
                   "allow_unknown": "race_date_unknown"}},
    {"id": "pain", "label": "Get out of pain", "strand": "mend"},
    {"id": "event", "label": "Get ready for an event (wedding, birthday…)", "strand": "move",
     "follow_up": {"field": "event_date", "type": "date", "label": "Event date"}},
    {"id": "health", "label": "Overall health & longevity", "strand": "mend"},
    {"id": "other", "label": "Something else", "strand": "mind",
     "follow_up": {"field": "other_text", "type": "text", "label": "Tell us more"}},
]

WHYS = [
    "Keep up with my kids", "Feel strong and confident", "Stay healthy as I age", "Perform in my sport",
    "Feel like myself again", "Prove something to myself", "Set an example for my family",
    "Get my energy back", "Be part of a community",
]

# Placeholder list: the ticket asks for "a fixed list" but doesn't name one. Confirm with the team.
HOME_EQUIPMENT = ["dumbbells", "kettlebells", "resistance_bands", "pull_up_bar", "bench",
                  "barbell", "cardio_machine", "yoga_mat", "none"]

YOUR_WEEK = {
    "minutes_per_session": {"min": 10, "max": 180},
    "sessions_per_week": {"min": 1, "max": 7},
    "locations": ["club", "home", "outdoors"],
    "home_equipment": HOME_EQUIPMENT,
    "monthly_budget": ["included_only", "under_100", "100_300", "300_plus"],
    "preferred_support": ["on_my_own", "with_weaver", "with_group", "mix"],
    "cycle_tracking": {"default": False},
    "tell_me_more": {"max_length": 2000},
}


def question_set():
    """What the question-set endpoint returns."""
    return {
        "questions": QUESTIONS,
        "goals": {"min": 2, "max": 4, "options": GOALS},
        "why": {"options": WHYS, "free_text": True, "optional": True},
        "your_week": YOUR_WEEK,
    }
