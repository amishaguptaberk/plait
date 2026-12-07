"""The app's notion of today (UTC). Tests move it with monkeypatch; nothing else changes it."""
from datetime import date, datetime, timezone


def today() -> date:
    return datetime.now(timezone.utc).date()
