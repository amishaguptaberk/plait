"""Server-side validation applied to every raw candidate before it is stored.

Pure functions. Nothing missing is filled in: a value, unit or date that is not on the
page stays null and carries a flag.
"""

import re
from datetime import date
from decimal import Decimal

from plait.extraction.types import RawCandidate, ValidatedCandidate
from plait.metrics import METRICS, aggregation_for, metric_for_label

_VALUE_RE = re.compile(r"^(<=|>=|<|>)?\s*(-?\d+(?:\.\d+)?)$")
_ISO_RE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})$")
_SLASH_RE = re.compile(r"^(\d{1,2})/(\d{1,2})/(\d{4})$")


def parse_value(text: str | None) -> tuple[Decimal | None, str | None, list[str]]:
    m = _VALUE_RE.match((text or "").strip())
    if m is None:
        return None, None, ["unreadable_value"]
    return Decimal(m.group(2)), m.group(1), []


def parse_unit(metric_id: str, text: str | None) -> tuple[str | None, list[str]]:
    unit = (text or "").strip()
    if not unit:
        return None, ["missing_unit"]
    if unit not in METRICS[metric_id]:
        return unit, ["unit_unrecognized"]
    return unit, []


def parse_date(text: str | None, declared_format: str | None) -> tuple[date | None, str | None, list[str]]:
    """Returns (date, raw_text_kept, flags). Raw text is kept only when the date is ambiguous."""
    raw = (text or "").strip()
    if not raw:
        return None, None, ["missing_date"]
    try:
        m = _ISO_RE.match(raw)
        if m:
            return date(int(m[1]), int(m[2]), int(m[3])), None, []
        m = _SLASH_RE.match(raw)
        if m and declared_format == "MM/DD/YYYY":
            return date(int(m[3]), int(m[1]), int(m[2])), None, []
        if m and declared_format == "DD/MM/YYYY":
            return date(int(m[3]), int(m[2]), int(m[1])), None, []
    except ValueError:
        pass
    return None, raw, ["ambiguous_date"]


def validate_candidate(raw: RawCandidate) -> tuple[ValidatedCandidate | None, str | None]:
    """Returns (candidate, None), or (None, note) when the metric is unknown and it is rejected."""
    metric_id = metric_for_label(raw.label)
    if metric_id is None:
        return None, f"Rejected unknown metric {raw.label!r} (page {raw.page}): {raw.source_text}"
    value, comparator, value_flags = parse_value(raw.value_text)
    unit, unit_flags = parse_unit(metric_id, raw.unit_text)
    measured, raw_date, date_flags = parse_date(raw.date_text, raw.date_format)
    return (
        ValidatedCandidate(
            page=raw.page,
            line_position=raw.line_position,
            metric_id=metric_id,
            document_label=raw.label,
            value=value,
            comparator=comparator,
            unit=unit,
            measurement_date=measured,
            raw_date_text=raw_date,
            aggregation=aggregation_for(metric_id),
            source_text=raw.source_text,
            extraction_method=raw.extraction_method,
            model_id=raw.model_id,
            flags=value_flags + unit_flags + date_flags + ([] if raw.source_text.strip() else ["no_source_text"]),
            simulated=raw.simulated,
        ),
        None,
    )


def validate_candidates(raws: list[RawCandidate]) -> tuple[list[ValidatedCandidate], list[str]]:
    accepted: list[ValidatedCandidate] = []
    notes: list[str] = []
    for raw in raws:
        candidate, note = validate_candidate(raw)
        if candidate is not None:
            accepted.append(candidate)
        if note:
            notes.append(note)
    return accepted, notes
