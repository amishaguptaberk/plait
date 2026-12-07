"""B3 (#8): the curated activity catalog, from the PLAIT menu in the prototype (sample data).

Every At Plait time and capacity is simulated: there is no booking. Clinical services and
diagnostics are kept for information only (proposable = False) and never reach eligibility.
"""

MENU = "From PLAIT menu (sample)"
HOME_SAMPLE = "Demo home session (sample)"
DEMO_INSTRUCTIONS = "Demo instructions, not professionally reviewed"
SIMULATED = "Simulated availability"
CREDIT_USD = 10

CLUB_HOURS = {
    "mon": ("05:30", "20:00"), "tue": ("05:30", "20:00"), "wed": ("05:30", "20:00"),
    "thu": ("05:30", "20:00"), "fri": ("05:30", "20:00"), "sat": ("07:30", "13:00"), "sun": ("13:00", "17:30"),
}
WEEKDAYS = ("mon", "tue", "wed", "thu", "fri")


def _week(weekday=(), sat=(), sun=(), days=WEEKDAYS):
    times = {d: list(weekday) for d in days}
    if sat:
        times["sat"] = list(sat)
    if sun:
        times["sun"] = list(sun)
    return times


# The prototype's sample class timetable (web/src/lib/data.js `sched`) and service slots (`slots`).
SERVICE_TIMES = _week(["06:00", "07:30", "09:00", "10:30", "12:00", "13:30", "15:00", "16:30", "18:00", "19:15"],
                      ["07:30", "08:45", "10:00", "11:15", "12:15"], ["13:00", "14:00", "15:00", "16:00", "16:45"])


def _club(capacity, times):
    return {"label": SIMULATED, "capacity": capacity, "times": times}


def _service():
    return {"label": SIMULATED, "capacity": None, "times": SERVICE_TIMES}


def _steps(*steps):
    return list(steps)


CATALOG = [
    # --- Club classes (At Plait) ---
    {"id": "strength_class", "name": "Strength", "kind": "class", "strand": "move", "room": "Strength Room",
     "duration_minutes": 60, "location": "club", "equipment": [], "difficulty": "hard",
     "goal_tags": ["strength", "fat", "event", "health"],
     "tags": ["strength", "weights", "weight training", "lifting", "squats", "barbell"],
     "cost": {"type": "included"}, "easier_alternative": "home_dumbbell_circuit",
     "availability": _club(18, _week(["05:30", "06:45", "17:15", "18:30"], ["08:00", "09:15"])),
     "instructions": _steps("Warm up for 10 minutes with the coach.", "Work through the day's main lift in sets.",
                            "Finish with the accessory circuit.", "Cool down and stretch.")},
    {"id": "engine_class", "name": "Engine", "kind": "class", "strand": "move", "room": "Training Room 2",
     "duration_minutes": 45, "location": "club", "equipment": [], "difficulty": "hard",
     "goal_tags": ["fat", "race", "event", "health"],
     "tags": ["cardio", "conditioning", "rowing", "bike", "hiit", "intervals"],
     "cost": {"type": "included"}, "easier_alternative": "run_club",
     "availability": _club(22, _week(["08:00", "09:15", "12:00"], ["10:30"])),
     "instructions": _steps("Warm up on the rower and bike.", "Work through the timed rounds at a pace you can hold.",
                            "Use the scaled version whenever you need it.", "Walk it off for 5 minutes.")},
    {"id": "flow_breathwork", "name": "Flow · Breathwork", "kind": "class", "strand": "mind", "room": "Stillness Room",
     "duration_minutes": 30, "location": "club", "equipment": [], "difficulty": "easy",
     "goal_tags": ["stress", "sleep"], "tags": ["breathwork", "breathing"],
     "cost": {"type": "included"}, "easier_alternative": None,
     "availability": _club(14, _week(["07:00", "18:00"], ["09:00"])),
     "instructions": _steps("Settle on a mat.", "Follow the guided breathing rounds.", "Rest in silence at the end.")},
    {"id": "flow_meditation", "name": "Flow · Meditation", "kind": "class", "strand": "mind", "room": "Stillness Room",
     "duration_minutes": 30, "location": "club", "equipment": [], "difficulty": "easy",
     "goal_tags": ["stress", "sleep"], "tags": ["meditation", "meditate", "mindfulness"],
     "cost": {"type": "included"}, "easier_alternative": None,
     "availability": _club(14, _week(["09:30"], sun=["16:00"])),
     "instructions": _steps("Sit or lie comfortably.", "Follow the guided meditation.", "Note how you feel afterwards.")},
    {"id": "flow_mobility", "name": "Flow · Mobility", "kind": "class", "strand": "mend", "room": "Stillness Room",
     "duration_minutes": 45, "location": "club", "equipment": [], "difficulty": "moderate",
     "goal_tags": ["pain", "health"], "tags": ["mobility", "stretching", "yoga"],
     "cost": {"type": "included"}, "easier_alternative": "home_mobility",
     "availability": _club(14, _week(["08:15"], ["10:15"])),
     "instructions": _steps("Start with joint circles.", "Move through the guided mobility sequence.",
                            "Hold the long stretches at the end.")},
    {"id": "run_club", "name": "Run Club", "kind": "class", "strand": "move", "room": "Leaves from Plait",
     "duration_minutes": 45, "location": "outdoors", "equipment": [], "difficulty": "moderate",
     "goal_tags": ["race", "community", "fat"], "tags": ["running", "run", "runs", "jogging"],
     "cost": {"type": "included"}, "easier_alternative": "outdoor_walk",
     "availability": _club(None, _week(["18:00"], ["07:30"], days=("tue", "thu"))),
     "instructions": _steps("Meet at the front desk.", "Run the group route at your own pace.",
                            "Regroup at the turnaround.", "Stretch together back at Plait.")},
    # --- Recovery and coaching at Plait ---
    {"id": "sauna_cold", "name": "Recovery: sauna + cold", "kind": "service", "strand": "mend",
     "room": "Communal sauna and cold plunge", "duration_minutes": 45, "location": "club", "equipment": [],
     "difficulty": "moderate", "goal_tags": ["pain", "sleep", "health"], "tags": ["sauna", "cold plunge", "ice bath"],
     "cost": {"type": "included"}, "easier_alternative": "compression", "availability": _service(),
     "instructions": _steps("Sauna for 10–15 minutes.", "Cold plunge for 1–3 minutes.", "Repeat up to three rounds.",
                            "Hydrate afterwards.")},
    {"id": "compression", "name": "Dynamic compression", "kind": "service", "strand": "mend", "room": "Wellness lounge",
     "duration_minutes": 30, "location": "club", "equipment": [], "difficulty": "easy",
     "goal_tags": ["pain"], "tags": ["compression"], "cost": {"type": "included"}, "easier_alternative": None,
     "availability": _service(), "instructions": _steps("Put on the compression boots.", "Relax for the session.")},
    {"id": "red_light_panels", "name": "Red light panels", "kind": "service", "strand": "mend", "room": "Wellness lounge",
     "duration_minutes": 15, "location": "club", "equipment": [], "difficulty": "easy",
     "goal_tags": ["pain", "health"], "tags": ["red light"], "cost": {"type": "included"}, "easier_alternative": None,
     "availability": _service(), "instructions": _steps("Stand in front of the panels.", "Stay for the timed session.")},
    {"id": "red_light_bed", "name": "Red light bed", "kind": "service", "strand": "mend", "room": "Wellness lounge",
     "duration_minutes": 20, "location": "club", "equipment": [], "difficulty": "easy",
     "goal_tags": ["pain", "health"], "tags": ["red light"],
     "cost": {"type": "add_on_daily", "add_on": "mend", "per_day": 1, "credits": 4}, "easier_alternative": None,
     "availability": _service(), "instructions": _steps("Lie in the bed.", "Stay for the timed session.")},
    {"id": "massage", "name": "Massage", "kind": "service", "strand": "mend", "room": "Treatment room",
     "duration_minutes": 60, "location": "club", "equipment": [], "difficulty": "easy",
     "goal_tags": ["pain", "stress"], "tags": ["massage"],
     "cost": {"type": "add_on_allowance", "add_on": "mend", "units": 2, "credits": 14}, "easier_alternative": None,
     "availability": _service(), "instructions": _steps("Tell the therapist where you feel tight.", "Relax.")},
    {"id": "acupuncture", "name": "Acupuncture", "kind": "service", "strand": "mend", "room": "Treatment room",
     "duration_minutes": 60, "location": "club", "equipment": [], "difficulty": "easy",
     "goal_tags": ["pain", "stress"], "tags": ["acupuncture", "needles"],
     "cost": {"type": "credits", "credits": 12}, "easier_alternative": None, "availability": _service(),
     "instructions": _steps("Talk through your goals with the acupuncturist.", "Rest during the session.")},
    {"id": "mindset_workshop", "name": "Mindset workshop", "kind": "service", "strand": "mind", "room": "Studio",
     "duration_minutes": 60, "location": "club", "equipment": [], "difficulty": "easy",
     "goal_tags": ["stress", "community"], "tags": ["workshop"], "cost": {"type": "free"}, "easier_alternative": None,
     "availability": _service(), "instructions": _steps("Join the group session.", "Try one tool during the week.")},
    {"id": "mindset_course", "name": "Mindset course", "kind": "service", "strand": "mind", "room": "Studio",
     "duration_minutes": 60, "location": "club", "equipment": [], "difficulty": "moderate",
     "goal_tags": ["stress", "other"], "tags": ["course"], "cost": {"type": "credits", "credits": 10},
     "easier_alternative": "flow_meditation", "availability": _service(),
     "instructions": _steps("Attend the weekly cohort session.", "Do the short practice between sessions.")},
    {"id": "personal_coaching", "name": "Personal coaching", "kind": "service", "strand": "move", "room": "Strength Room",
     "duration_minutes": 60, "location": "club", "equipment": [], "difficulty": "moderate",
     "goal_tags": ["strength", "race", "event"], "tags": ["personal training", "personal coaching"],
     "cost": {"type": "credits", "credits": 12}, "easier_alternative": "home_bodyweight", "availability": _service(),
     "instructions": _steps("Share your goal with your coach.", "Train 1:1 on the plan they set.")},
    {"id": "nutrition_coaching", "name": "Nutrition coaching", "kind": "service", "strand": "maint", "room": "Coaching room",
     "duration_minutes": 45, "location": "club", "equipment": [], "difficulty": "easy",
     "goal_tags": ["nutrition", "fat"], "tags": ["nutrition", "diet"], "cost": {"type": "credits", "credits": 10},
     "easier_alternative": None, "availability": _service(),
     "instructions": _steps("Bring a typical day of eating.", "Agree one change to try this week.")},
    {"id": "lifestyle_coaching", "name": "Lifestyle coaching", "kind": "service", "strand": "maint", "room": "Coaching room",
     "duration_minutes": 45, "location": "club", "equipment": [], "difficulty": "easy",
     "goal_tags": ["sleep", "health"], "tags": ["lifestyle coaching"], "cost": {"type": "credits", "credits": 10},
     "easier_alternative": None, "availability": _service(),
     "instructions": _steps("Talk through sleep, routines and habits.", "Pick one habit to start.")},
    {"id": "goal_setting", "name": "Goal-setting session", "kind": "service", "strand": "maint", "room": "With your Weaver",
     "duration_minutes": 45, "location": "club", "equipment": [], "difficulty": "easy",
     "goal_tags": ["other", "community"], "tags": ["goal setting"], "cost": {"type": "credits", "credits": 10},
     "easier_alternative": None, "availability": _service(),
     "instructions": _steps("Review your goals with your Weaver.", "Agree what the next month looks like.")},
    # --- On your own ---
    {"id": "home_dumbbell_circuit", "name": "Home dumbbell circuit", "kind": "home_session", "strand": "move",
     "room": None, "duration_minutes": 30, "location": "home", "equipment": ["dumbbells"], "difficulty": "moderate",
     "goal_tags": ["strength", "fat"], "tags": ["strength", "weights", "dumbbells", "home workout"],
     "cost": {"type": "free"}, "easier_alternative": "home_bodyweight", "availability": None,
     "instructions": _steps("Warm up for 5 minutes.", "3 rounds: 10 goblet squats, 10 rows each side, 10 presses.",
                            "Rest 90 seconds between rounds.")},
    {"id": "home_bodyweight", "name": "Home bodyweight session", "kind": "home_session", "strand": "move", "room": None,
     "duration_minutes": 25, "location": "home", "equipment": [], "difficulty": "easy",
     "goal_tags": ["fat", "health", "event"], "tags": ["bodyweight", "home workout"], "cost": {"type": "free"},
     "easier_alternative": None, "availability": None,
     "instructions": _steps("3 rounds: 10 squats, 8 push-ups (on knees is fine), 20-second plank.", "Rest as needed.")},
    {"id": "home_mobility", "name": "Home mobility flow", "kind": "home_session", "strand": "mend", "room": None,
     "duration_minutes": 20, "location": "home", "equipment": ["yoga_mat"], "difficulty": "easy",
     "goal_tags": ["pain", "health"], "tags": ["mobility", "stretching", "yoga"], "cost": {"type": "free"},
     "easier_alternative": None, "availability": None,
     "instructions": _steps("Cat-cow, hip openers and thoracic rotations.", "Hold each stretch for 30 seconds.")},
    {"id": "outdoor_walk", "name": "Outdoor walk", "kind": "outdoor_session", "strand": "move", "room": None,
     "duration_minutes": 30, "location": "outdoors", "equipment": [], "difficulty": "easy",
     "goal_tags": ["health", "fat", "stress"], "tags": ["walking", "walk", "walks"], "cost": {"type": "free"},
     "easier_alternative": None, "availability": None,
     "instructions": _steps("Walk at a pace where you can still talk.", "Aim for 30 minutes.")},
    # --- On your own habits, checked off per day ---
    {"id": "habit_sleep", "name": "Sleep 7+ hours", "kind": "habit", "strand": "maint", "room": None,
     "duration_minutes": None, "location": None, "equipment": [], "difficulty": "easy", "goal_tags": ["sleep", "health"],
     "tags": ["sleep"], "cost": {"type": "free"}, "easier_alternative": None, "availability": None,
     "instructions": _steps("Set a regular bedtime.", "Check it off when you've slept 7 hours or more.")},
    {"id": "habit_water", "name": "Daily water target", "kind": "habit", "strand": "maint", "room": None,
     "duration_minutes": None, "location": None, "equipment": [], "difficulty": "easy",
     "goal_tags": ["nutrition", "health"], "tags": ["water", "hydration"], "cost": {"type": "free"},
     "easier_alternative": None, "availability": None,
     "instructions": _steps("Keep a bottle with you.", "Check it off when you reach your daily target.")},
    {"id": "habit_protein", "name": "Daily protein target", "kind": "habit", "strand": "maint", "room": None,
     "duration_minutes": None, "location": None, "equipment": [], "difficulty": "easy",
     "goal_tags": ["nutrition", "strength"], "tags": ["protein"], "cost": {"type": "free"},
     "easier_alternative": None, "availability": None,
     "instructions": _steps("Include protein at each meal.", "Check it off when you reach your daily target.")},
    {"id": "habit_affirmation", "name": "Daily affirmation", "kind": "habit", "strand": "mind", "room": None,
     "duration_minutes": None, "location": None, "equipment": [], "difficulty": "easy", "goal_tags": ["stress"],
     "tags": ["affirmation", "affirmations"], "cost": {"type": "free"}, "easier_alternative": None, "availability": None,
     "instructions": _steps("Write or say one sentence for the day.", "Check it off.")},
    # --- Clinical services and diagnostics: information only, never proposed ---
    *[{"id": i, "name": n, "kind": "clinical", "strand": s, "room": r, "duration_minutes": d, "location": "club",
       "equipment": [], "difficulty": "easy", "goal_tags": [], "tags": [], "cost": c, "easier_alternative": None,
       "availability": None, "instructions": [], "proposable": False}
      for i, n, s, r, d, c in [
          ("im_shot", "IM shot", "mend", "B12, vitamin D, glutathione", 15, {"type": "credits", "credits": 3}),
          ("iv_therapy", "IV therapy", "mend", "Hydration, recovery, immunity", 45, {"type": "usd", "usd": 99}),
          ("hbot", "Hyperbaric oxygen (HBOT)", "mend", "Hyperbaric chamber", 60,
           {"type": "add_on_allowance", "add_on": "mend", "units": 1, "credits": 16}),
          ("dexa", "DEXA body composition", "maint", "Included at join and renewal", 20, {"type": "credits", "credits": 5}),
          ("pnoe", "PNOE metabolic test", "maint", "Included at join and renewal", 45, {"type": "credits", "credits": 8}),
      ]],
]
