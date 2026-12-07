# plait_assessment (B1, #4)

Assessment logic for B1: the question set, submission validation and the deterministic
self-reported score. It is plain Python with no web framework or database, so it can move
into the backend once F0 (#2) lands.

- `question_set()`: what the question-set endpoint returns.
- `validate_submission(sub)`: a list of `{field, message}` errors (an empty list means valid). The API returns these as a 422.
- `score(answers)`: strand scores, overall and connection, labeled "Self-reported starting score".
- `pain_flag(sub)`: the pain level and description for the matcher and the Weaver. Pain is never scored.

```sh
python3 -m venv .venv && .venv/bin/pip install pytest
.venv/bin/pytest -q
```

Waiting on F0: the endpoints, stored versions and history, Diane's persona seed, access rules, and the frontend wiring.
