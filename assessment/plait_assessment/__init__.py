"""B1 (#4) assessment logic, kept independent of the backend until F0 lands."""
from .questions import GOALS, QUESTIONS, STRANDS, WHYS, YOUR_WEEK, question_set
from .scoring import SELF_REPORT_LABEL, item_score, pain_flag, score
from .validation import validate_submission
