import hashlib
import json
import shutil
import subprocess
from dataclasses import replace
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

from plait import eval as extraction_eval
from plait.eval import FIELDS, SIMULATED_HEADING, code_revision, run_eval
from plait.extraction.fixture_adapter import FIXTURE_DIR, FixtureExtractor
from plait.extraction.pdf_text import PdfTextExtractor
from plait.extraction.types import ExtractionResult, RawCandidate
from plait.extraction.types import RawCandidate as _Raw  # noqa: F401
from plait.extraction.vision import CHART_NOTE, VisionExtractor
from plait.model_client import NoCredentialClient, ScriptedModelClient

NOW = datetime(2026, 12, 6, 12, 0, tzinfo=timezone.utc)
REAL = {"pdf_text": PdfTextExtractor(), "fixture": FixtureExtractor()}


def _subset(tmp_path: Path, *names: str) -> Path:
    dest = tmp_path / "fixtures"
    dest.mkdir()
    for name in names:
        shutil.copy(FIXTURE_DIR / name, dest / name)
        shutil.copy(FIXTURE_DIR / (name.rsplit(".", 1)[0] + ".truth.json"), dest)
    return dest


def _run(adapters, fixtures_dir=FIXTURE_DIR, **kw):
    return run_eval(adapters, fixtures_dir, revision="abc1234", now=NOW, **kw)


def _runs(report, adapter):
    return [r for r in report.data["simulated"]["runs"] if r["adapter"] == adapter]


class Tweak:
    """Wraps pdf_text and edits its result."""

    def __init__(self, edit):
        self._edit = edit

    def extract(self, data, media_type):
        return self._edit(PdfTextExtractor().extract(data, media_type))


def test_pdf_text_scores_100_percent_on_every_field_for_every_text_layer_fixture():
    """Suite gate: pdf_text must be exact on the text-layer fixtures. Live results never gate."""
    report = _run(REAL)
    runs = [r for r in _runs(report, "pdf_text") if r["status"] == "scored"]
    assert [r["fixture"] for r in runs] == ["lab_panel_1.pdf", "lab_panel_2.pdf", "lab_panel_edge.pdf"]
    for r in runs:
        assert r["expected"] == 12 and r["missed"] == 0 and r["hallucinated"] == 0
        for f in FIELDS:
            assert r["fields"][f] == {"correct": 12, "total": 12, "accuracy": 1.0}, (r["fixture"], f)
    assert report.chart_count == 0


def test_not_a_lab_is_reported_unsupported_not_as_an_accuracy_row():
    report = _run(REAL)
    row = next(r for r in _runs(report, "pdf_text") if r["fixture"] == "not_a_lab.pdf")
    assert row["status"] == "unsupported" and "fields" not in row


def test_flags_are_scored_as_precision_and_recall_with_na_when_none_exist():
    report = _run(REAL)
    by = {r["fixture"]: r["flags"] for r in _runs(report, "pdf_text") if r["status"] == "scored"}
    assert by["lab_panel_1.pdf"]["precision"] is None and by["lab_panel_1.pdf"]["recall"] is None
    assert by["lab_panel_edge.pdf"]["precision"] == 1.0 and by["lab_panel_edge.pdf"]["recall"] == 1.0
    assert by["lab_panel_edge.pdf"]["expected"] == 14  # 12 ambiguous dates + unreadable value + missing unit


def test_flag_precision_drops_when_an_unexpected_flag_appears(tmp_path):
    d = _subset(tmp_path, "lab_panel_1.pdf")

    def drop_unit(result):  # a missing unit raises an unexpected missing_unit flag
        first, *rest = result.candidates
        return ExtractionResult([replace(first, unit_text=None), *rest])

    row = _runs(_run({"pdf_text": Tweak(drop_unit)}, d), "pdf_text")[0]
    assert row["flags"]["predicted"] == 1 and row["flags"]["precision"] == 0.0
    assert row["fields"]["unit"] == {"correct": 11, "total": 12, "accuracy": 11 / 12}


def test_one_wrong_value_lowers_value_accuracy_by_exactly_one_over_n(tmp_path):
    d = _subset(tmp_path, "lab_panel_1.pdf")

    def wrong_value(result):
        first, *rest = result.candidates
        return ExtractionResult([replace(first, value_text="99.9"), *rest])

    row = _runs(_run({"pdf_text": Tweak(wrong_value)}, d), "pdf_text")[0]
    assert row["fields"]["value"]["correct"] == 11 and row["fields"]["value"]["total"] == 12
    assert row["fields"]["value"]["accuracy"] == pytest.approx(1 - 1 / 12)
    for f in FIELDS:
        if f != "value":
            assert row["fields"][f]["accuracy"] == 1.0


def test_a_missed_candidate_counts_as_wrong_in_every_field(tmp_path):
    d = _subset(tmp_path, "lab_panel_1.pdf")
    row = _runs(_run({"pdf_text": Tweak(lambda r: ExtractionResult(r.candidates[1:]))}, d), "pdf_text")[0]
    assert row["missed"] == 1 and row["hallucinated"] == 0
    assert all(row["fields"][f]["correct"] == 11 and row["fields"][f]["total"] == 12 for f in FIELDS)


def test_an_extra_candidate_counts_as_one_hallucination(tmp_path):
    d = _subset(tmp_path, "lab_panel_1.pdf")

    def extra(result):
        first = result.candidates[0]
        return ExtractionResult([*result.candidates, replace(first, label="Ferritin", line_position=99)])

    row = _runs(_run({"pdf_text": Tweak(extra)}, d), "pdf_text")[0]
    assert row["hallucinated"] == 1 and row["missed"] == 0
    assert row["fields"]["value"]["accuracy"] == 1.0


def test_a_chart_method_candidate_gives_a_nonzero_chart_count_and_exit_code(tmp_path, monkeypatch):
    d = _subset(tmp_path, "lab_panel_1.pdf")

    def chart_candidate(result):
        first = result.candidates[0]
        return ExtractionResult([*result.candidates, replace(first, extraction_method="chart_read")])

    stub = {"pdf_text": Tweak(chart_candidate)}
    report = _run(stub, d)
    assert report.chart_count == 1 and _runs(report, "pdf_text")[0]["chart_derived"] == 1

    monkeypatch.setattr(extraction_eval, "default_adapters", lambda: stub)
    monkeypatch.setattr(extraction_eval, "FIXTURE_DIR", d)
    assert extraction_eval.main(["--out", str(tmp_path / "out")]) == 1


def test_cli_exits_zero_and_writes_markdown_and_json_for_the_real_fixtures(tmp_path):
    out = tmp_path / "out"
    assert extraction_eval.main(["--out", str(out)]) == 0
    data = json.loads((out / "extraction-eval.json").read_text())
    md = (out / "extraction-eval.md").read_text()
    assert data["chart_derived_total"] == 0 and data["live"]["status"] == "skipped"
    assert "## Simulated: not OCR accuracy" in md and "Live model: skipped" in md
    assert data["fixture_set_hash"] in md


def test_without_the_live_flag_nothing_calls_the_model():
    client = ScriptedModelClient()  # empty queue: any request would raise
    report = _run(REAL, live=False, model_client=client)
    assert client.requests == []
    assert report.data["live"]["status"] == "skipped" and report.data["live"]["runs"] == []
    assert "Live model: skipped" in report.to_markdown()


def test_live_flag_without_a_credential_is_skipped_with_a_message():
    for client in (None, NoCredentialClient()):
        report = _run(REAL, live=True, model_client=client)
        assert report.data["live"]["status"] == "skipped"
        assert "no model credential" in report.to_markdown()


def _vision_response(fixture: str) -> dict:
    truth = json.loads((FIXTURE_DIR / (fixture.rsplit(".", 1)[0] + ".truth.json")).read_text())["candidates"]
    return {
        "readings": [
            {
                "label": t["document_label"],
                "raw_value_text": t["value"],
                "unit_text": t["unit"],
                "raw_date_text": t["measurement_date"],
                "page": 1,
                "source_text": t["source_text"],
                "from_chart": False,
            }
            for t in truth
        ]
    }


def test_live_flag_with_a_credential_produces_a_live_section_labeled_with_the_model_id(tmp_path):
    d = _subset(tmp_path, "dexa_report.png")
    client = ScriptedModelClient([_vision_response("dexa_report.png")])
    report = _run({}, d, live=True, model_client=client, model_id="test-model-1")
    assert len(client.requests) == 1
    live = report.data["live"]
    assert live["status"] == "run" and live["model_id"] == "test-model-1"
    assert live["runs"][0]["adapter"] == "vision_llm" and live["runs"][0]["model_id"] == "test-model-1"
    assert live["runs"][0]["fields"]["value"]["accuracy"] == 1.0
    md = report.to_markdown()
    assert "## Live model (test-model-1)" in md
    # live rows never sit under the simulated heading
    assert md.index("## Live model") > md.index(f"## {SIMULATED_HEADING}")
    assert "vision_llm" not in md.split("## Live model")[0]
    assert all(r["adapter"] != "vision_llm" for r in report.data["simulated"]["runs"])


def test_a_live_model_error_is_reported_as_a_result_not_a_crash(tmp_path):
    d = _subset(tmp_path, "dexa_report.png")
    report = _run({}, d, live=True, model_client=ScriptedModelClient([]), model_id="m")
    row = report.data["live"]["runs"][0]
    assert row["status"] == "error" and row["missed"] == 3


def test_report_records_fixture_set_hash_revision_timestamp_adapter_and_model(tmp_path):
    d = _subset(tmp_path, "lab_panel_1.pdf", "dexa_report.png")
    files = sorted(p for p in d.iterdir())
    expected = hashlib.sha256(
        json.dumps([[p.name, hashlib.sha256(p.read_bytes()).hexdigest()] for p in files]).encode()
    ).hexdigest()
    report = _run(REAL, d)
    md = report.to_markdown()
    assert report.data["fixture_set_hash"] == expected and expected in md
    assert report.data["revision"] == "abc1234" and "abc1234" in md
    assert report.data["generated_at"] == "2026-12-06T12:00:00+00:00"
    assert {r["adapter"] for r in report.data["simulated"]["runs"]} == {"pdf_text", "fixture"}

    (d / "lab_panel_1.truth.json").write_text("{\"candidates\": [], \"page_count\": 1}")
    assert _run(REAL, d).data["fixture_set_hash"] != expected


def test_a_dropped_chart_region_is_informational_and_does_not_fail_the_run(tmp_path, monkeypatch):
    d = _subset(tmp_path, "lab_panel_1.pdf")
    stub = {"pdf_text": Tweak(lambda r: ExtractionResult(r.candidates, [CHART_NOTE]))}
    report = _run(stub, d)
    assert report.chart_count == 0 and report.data["chart_regions_dropped_total"] == 1
    assert _runs(report, "pdf_text")[0]["chart_regions_dropped"] == 1
    assert "Chart regions dropped (informational): 1" in report.to_markdown()

    monkeypatch.setattr(extraction_eval, "default_adapters", lambda: stub)
    monkeypatch.setattr(extraction_eval, "FIXTURE_DIR", d)
    assert extraction_eval.main(["--out", str(tmp_path / "out")]) == 0


def test_live_vision_drops_a_chart_reading_so_none_reaches_candidates_and_the_cli_exits_zero(tmp_path, monkeypatch):
    d = _subset(tmp_path, "dexa_report.png")
    response = _vision_response("dexa_report.png")
    response["readings"].append(
        {"label": "Body fat", "raw_value_text": "40.0", "unit_text": "%", "raw_date_text": None,
         "page": 1, "source_text": "trend plot", "from_chart": True}
    )
    client = ScriptedModelClient([response])
    report = _run({}, d, live=True, model_client=client, model_id="test-model-1")
    row = report.data["live"]["runs"][0]
    assert row["chart_derived"] == 0 and row["chart_regions_dropped"] == 1
    assert row["hallucinated"] == 0 and row["fields"]["value"]["accuracy"] == 1.0

    import plait.model_client as mc

    monkeypatch.setattr(mc, "get_model_client", lambda settings: ScriptedModelClient([response]))
    monkeypatch.setattr(extraction_eval, "load_env_file", lambda *a, **k: None)
    monkeypatch.setattr(extraction_eval, "default_adapters", lambda: {})
    monkeypatch.setattr(extraction_eval, "FIXTURE_DIR", d)
    assert extraction_eval.main(["--live", "--out", str(tmp_path / "out")]) == 0


# ---- repair round 1


class _KeepsChartReadings(VisionExtractor):
    """A broken vision extractor that no longer drops from_chart readings."""

    def extract(self, data, media_type):
        images = extraction_eval_images(data, media_type)
        candidates = []
        for page_no, (image_type, image_data) in enumerate(images, start=1):
            for i, r in enumerate(self._read_page(image_type, image_data, page_no, len(images))):
                candidates.append(
                    RawCandidate(page=page_no, line_position=i, label=r["label"], value_text=r["raw_value_text"],
                                 unit_text=r["unit_text"], date_text=r["raw_date_text"], date_format=None,
                                 source_text=r["source_text"], extraction_method="vision_llm", model_id=self._model_id)
                )
        return ExtractionResult(candidates)


def extraction_eval_images(data, media_type):
    from plait.extraction import vision

    return vision._page_images_from_image(data)


def _chart_response():
    response = _vision_response("dexa_report.png")
    response["readings"].append(
        {"label": "Body fat", "raw_value_text": "40.0", "unit_text": "%", "raw_date_text": "2026-10-02",
         "page": 1, "source_text": "trend plot", "from_chart": True}
    )
    return response


def test_a_chart_reading_that_leaks_into_candidates_is_counted_and_fails_the_cli(tmp_path, monkeypatch):
    d = _subset(tmp_path, "dexa_report.png")
    monkeypatch.setattr(extraction_eval, "VisionExtractor", _KeepsChartReadings)
    report = _run({}, d, live=True, model_client=ScriptedModelClient([_chart_response()]), model_id="m")
    row = report.data["live"]["runs"][0]
    assert report.chart_count == 1 and row["chart_derived"] == 1 and row["hallucinated"] == 1

    import plait.model_client as mc

    monkeypatch.setattr(mc, "get_model_client", lambda settings: ScriptedModelClient([_chart_response()]))
    monkeypatch.setattr(extraction_eval, "load_env_file", lambda *a, **k: None)
    monkeypatch.setattr(extraction_eval, "default_adapters", lambda: {})
    monkeypatch.setattr(extraction_eval, "FIXTURE_DIR", d)
    assert extraction_eval.main(["--live", "--out", str(tmp_path / "out")]) == 1


def test_the_fixture_adapter_rows_are_exactly_the_three_visual_fixtures_in_the_simulated_section():
    report = _run(REAL)
    rows = _runs(report, "fixture")
    assert [(r["fixture"], r["status"]) for r in rows] == [
        ("dexa_report.png", "scored"), ("dexa_report_scan.pdf", "scored"), ("lab_panel_1_scan.jpg", "scored"),
    ]
    assert report.data["simulated"]["heading"] == "Simulated: not OCR accuracy"
    assert all(r["adapter"] != "fixture" for r in report.data["live"]["runs"])


def _only_wrong(row, field):
    for f in FIELDS:
        want = 11 if f == field else 12
        assert row["fields"][f]["correct"] == want and row["fields"][f]["total"] == 12, f
    assert row["fields"][field]["accuracy"] == pytest.approx(11 / 12)


def _first(result, **changes):
    first, *rest = result.candidates
    return ExtractionResult([replace(first, **changes), *rest])


def test_one_wrong_date_lowers_only_date_accuracy(tmp_path):
    d = _subset(tmp_path, "lab_panel_1.pdf")
    row = _runs(_run({"pdf_text": Tweak(lambda r: _first(r, date_text="2026-01-01"))}, d), "pdf_text")[0]
    _only_wrong(row, "measurement_date")


def test_a_wrong_comparator_counts_against_value_only(tmp_path):
    d = _subset(tmp_path, "lab_panel_1.pdf")
    row = _runs(_run({"pdf_text": Tweak(lambda r: _first(r, value_text="<13.8"))}, d), "pdf_text")[0]
    _only_wrong(row, "value")


def test_a_wrong_metric_id_is_paired_by_label_and_lowers_only_metric_id_accuracy(tmp_path, monkeypatch):
    d = _subset(tmp_path, "lab_panel_1.pdf")
    real = extraction_eval.validate_candidates

    def validate(raws):
        out, notes = real(raws)
        return [replace(out[0], metric_id="not_hemoglobin"), *out[1:]], notes

    monkeypatch.setattr(extraction_eval, "validate_candidates", validate)
    row = _runs(_run({"pdf_text": PdfTextExtractor()}, d), "pdf_text")[0]
    _only_wrong(row, "metric_id")
    assert row["matched"] == 12 and row["missed"] == 0 and row["hallucinated"] == 0  # label fallback paired it


def test_a_wrong_aggregation_lowers_only_aggregation_accuracy(tmp_path, monkeypatch):
    d = _subset(tmp_path, "lab_panel_1.pdf")
    real = extraction_eval.validate_candidates

    def validate(raws):
        out, notes = real(raws)
        return [replace(out[0], aggregation="scan_result"), *out[1:]], notes

    monkeypatch.setattr(extraction_eval, "validate_candidates", validate)
    _only_wrong(_runs(_run({"pdf_text": PdfTextExtractor()}, d), "pdf_text")[0], "aggregation")


def test_a_candidate_on_the_wrong_page_is_not_paired(tmp_path):
    d = _subset(tmp_path, "lab_panel_1.pdf")
    row = _runs(_run({"pdf_text": Tweak(lambda r: _first(r, page=2))}, d), "pdf_text")[0]
    assert row["missed"] == 1 and row["hallucinated"] == 1 and row["matched"] == 11


def test_one_missed_and_one_extra_give_equal_counts_so_hallucination_is_not_predicted_minus_expected(tmp_path):
    d = _subset(tmp_path, "lab_panel_1.pdf")

    def swap(result):
        first, *rest = result.candidates
        return ExtractionResult([*rest, replace(first, label="Ferritin", line_position=99)])

    row = _runs(_run({"pdf_text": Tweak(swap)}, d), "pdf_text")[0]
    assert row["predicted"] == row["expected"] == 12
    assert row["missed"] == 1 and row["hallucinated"] == 1


def test_a_non_utc_timestamp_is_normalised_to_utc():
    local = datetime(2026, 12, 6, 7, 0, tzinfo=timezone(timedelta(hours=-5)))
    assert run_eval(REAL, FIXTURE_DIR, revision="r", now=local).data["generated_at"] == "2026-12-06T12:00:00+00:00"


def test_revision_is_the_short_head_and_gains_dirty_exactly_when_the_tree_has_changes():
    def runner(status):
        def run(*args):
            if args[0] == "rev-parse":
                return "abc1234"
            assert args[0] == "status"
            return status
        return run

    assert code_revision(runner("")) == "abc1234"
    assert code_revision(runner(" M file")) == "abc1234+dirty"

    def broken(*args):
        raise OSError("no git")

    assert code_revision(broken) == "unknown"


def test_real_revision_matches_git_head_and_dirty_state():
    root = extraction_eval.REPO_ROOT
    git = lambda *a: subprocess.run(["git", *a], cwd=root, capture_output=True, text=True, check=True).stdout.strip()
    expected = git("rev-parse", "--short", "HEAD") + ("+dirty" if git("status", "--porcelain") else "")
    assert code_revision() == expected
