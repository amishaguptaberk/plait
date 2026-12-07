import hashlib
import json
from datetime import date
from decimal import Decimal
from pathlib import Path

import pytest

from plait.extraction.pdf_text import read_pages
from plait.extraction.types import RawCandidate
from plait.extraction.validation import validate_candidate, validate_candidates
from plait.metrics import METRICS, metric_for_label
from plait.synthetic.generate import STAMP, generate_all

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures" / "synthetic"
NAMES = ["lab_panel_1", "lab_panel_2", "lab_panel_edge", "not_a_lab"]
ANALYTES = {"hemoglobin", "hematocrit", "wbc", "platelets", "ferritin", "vitamin_d_25oh",
            "total_cholesterol", "ldl", "hdl", "triglycerides", "hba1c", "tsh"}


def test_regenerating_fixtures_is_byte_identical_to_committed(tmp_path):
    generate_all(tmp_path)
    for name in NAMES:
        for suffix in (".pdf", ".truth.json"):
            fresh = hashlib.sha256((tmp_path / f"{name}{suffix}").read_bytes()).hexdigest()
            committed = hashlib.sha256((FIXTURES / f"{name}{suffix}").read_bytes()).hexdigest()
            assert fresh == committed, f"{name}{suffix}"


@pytest.mark.parametrize("name", NAMES)
def test_every_page_is_stamped_synthetic(name):
    pages = read_pages((FIXTURES / f"{name}.pdf").read_bytes())
    assert pages and all(STAMP in lines for lines in pages)


def test_panels_have_the_same_twelve_analytes_and_expected_dates():
    for name, collected in (("lab_panel_1", "2026-09-15"), ("lab_panel_2", "2026-11-17")):
        truth = json.loads((FIXTURES / f"{name}.truth.json").read_text())["candidates"]
        assert {c["metric_id"] for c in truth} == ANALYTES and len(truth) == 12
        assert {c["measurement_date"] for c in truth} == {collected}
    edge = json.loads((FIXTURES / "lab_panel_edge.truth.json").read_text())["candidates"]
    assert {c["metric_id"] for c in edge} == ANALYTES
    assert {c["raw_date_text"] for c in edge} == {"03/04/2026"}


def test_catalog_lists_allowed_units_for_each_metric():
    assert set(METRICS) == ANALYTES | {"body_fat_percent", "lean_mass", "bmd_t_score"}
    assert METRICS["ferritin"] == ("ng/mL",) and "K/uL" in METRICS["wbc"]
    assert metric_for_label("Vitamin D, 25-OH") == "vitamin_d_25oh"
    assert metric_for_label("Mystery  Marker") is None


def raw(**kw):
    base = dict(page=1, line_position=5, label="Ferritin", value_text="42", unit_text="ng/mL",
                date_text="2026-09-15", date_format=None, source_text="Ferritin 42 ng/mL (ref 15-150)",
                extraction_method="pdf_text")
    return RawCandidate(**{**base, **kw})


def test_valid_candidate_has_no_flags():
    c, note = validate_candidate(raw())
    assert note is None and c.flags == [] and c.value == Decimal("42")
    assert c.measurement_date == date(2026, 9, 15) and c.aggregation == "single_value"


def test_unknown_metric_is_rejected_with_a_document_note():
    accepted, notes = validate_candidates([raw(label="Zorblax"), raw()])
    assert [c.metric_id for c in accepted] == ["ferritin"]
    assert len(notes) == 1 and "Zorblax" in notes[0]


@pytest.mark.parametrize("text,value,comparator,flags", [
    ("##.#", None, None, ["unreadable_value"]),
    (None, None, None, ["unreadable_value"]),
    ("<0.5", Decimal("0.5"), "<", []),
    (">=100", Decimal("100"), ">=", []),
    ("1,5", None, None, ["unreadable_value"]),
    ("-", None, None, ["unreadable_value"]),
    ("--", None, None, ["unreadable_value"]),
    ("-1.1", Decimal("-1.1"), None, []),
])
def test_value_parsing(text, value, comparator, flags):
    c, _ = validate_candidate(raw(value_text=text))
    assert (c.value, c.comparator, c.flags) == (value, comparator, flags)


def test_unit_validation():
    assert validate_candidate(raw(unit_text=None))[0].flags == ["missing_unit"]
    assert validate_candidate(raw(unit_text=None))[0].unit is None
    c = validate_candidate(raw(unit_text="mg/dL"))[0]
    assert c.unit == "mg/dL" and c.flags == ["unit_unrecognized"]


@pytest.mark.parametrize("text,fmt,expected,raw_kept,flags", [
    (None, None, None, None, ["missing_date"]),
    ("03/04/2026", None, None, "03/04/2026", ["ambiguous_date"]),
    ("03/04/2026", "MM/DD/YYYY", date(2026, 3, 4), None, []),
    ("03/04/2026", "DD/MM/YYYY", date(2026, 4, 3), None, []),
    ("2026-13-45", None, None, "2026-13-45", ["ambiguous_date"]),
])
def test_date_validation(text, fmt, expected, raw_kept, flags):
    c = validate_candidate(raw(date_text=text, date_format=fmt))[0]
    assert (c.measurement_date, c.raw_date_text, c.flags) == (expected, raw_kept, flags)
