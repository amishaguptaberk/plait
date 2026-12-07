"""Extraction eval: run each adapter over the synthetic fixtures and score it against ground truth.

    uv run python -m plait.eval [--live] [--out DIR]

Scoring compares validated candidates (what would be stored) with the fixture's truth file.
Results from the labeled fixture adapter are simulated and reported apart from live model
results. JSON is the source of truth; the Markdown report is rendered from it.
"""

import argparse
import hashlib
import json
import subprocess
import sys
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

from plait.extraction.fixture_adapter import FIXTURE_DIR, KNOWN_FILES, FixtureExtractor
from plait.extraction.pdf_text import PdfTextExtractor
from plait.extraction.types import ExtractionResult, Extractor, UnsupportedFormat
from plait.extraction.validation import validate_candidates
from plait.extraction.vision import CHART_NOTE, VisionExtractor
from plait.model_client import ModelClient
from plait.settings import REPO_ROOT, Settings, load_env_file

SIMULATED_HEADING = "Simulated: not OCR accuracy"
LIVE_HEADING = "Live model"
FIELDS = ("metric_id", "value", "unit", "measurement_date", "aggregation")
MEDIA_TYPES = {".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg"}
DEFINITIONS = (
    "Candidates are paired with ground truth by (page, metric ID), falling back to (page, label). "
    "A field is correct when it equals the ground truth exactly (value includes its comparator). "
    "Field accuracy = correct fields / expected candidates, so a missed candidate counts as wrong. "
    "Flag precision and recall are over (candidate, flag) pairs; n/a when there are no flags on "
    "either side. Hallucinated = predicted candidates with no ground-truth counterpart. "
    "Chart-derived counts candidates in the adapter output that came from a chart; it must be 0. "
    "Chart regions dropped counts documents where the adapter reported \"chart region not extracted\"; "
    "that is the desired behaviour and informational only."
)


def default_adapters() -> dict[str, Extractor]:
    return {"pdf_text": PdfTextExtractor(), "fixture": FixtureExtractor()}


@dataclass(frozen=True)
class EvalReport:
    data: dict

    @property
    def chart_count(self) -> int:
        return self.data["chart_derived_total"]

    def to_json(self) -> str:
        return json.dumps(self.data, indent=2, sort_keys=True) + "\n"

    def to_markdown(self) -> str:
        return _render_markdown(self.data)


# ---------------------------------------------------------------- fixtures and provenance


def fixture_set_hash(fixtures_dir: Path) -> tuple[str, list[dict]]:
    files = [
        {"name": p.name, "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}
        for p in sorted(fixtures_dir.iterdir())
        if p.is_file()
    ]
    digest = hashlib.sha256(json.dumps([[f["name"], f["sha256"]] for f in files]).encode()).hexdigest()
    return digest, files


def code_revision() -> str:
    try:
        run = lambda *a: subprocess.run(  # noqa: E731
            ["git", *a], cwd=REPO_ROOT, capture_output=True, text=True, check=True, timeout=20
        ).stdout.strip()
        rev = run("rev-parse", "--short", "HEAD")
        return rev + ("+dirty" if run("status", "--porcelain") else "")
    except Exception:
        return "unknown"


def _fixtures(fixtures_dir: Path) -> list[tuple[str, Path, dict, str]]:
    """(name, file path, truth, group) per fixture; group is 'visual' or 'text'."""
    out = []
    for truth_path in sorted(fixtures_dir.glob("*.truth.json")):
        stem = truth_path.name[: -len(".truth.json")]
        source = next((p for p in sorted(fixtures_dir.glob(stem + ".*")) if p.suffix in MEDIA_TYPES), None)
        if source is None:
            continue
        group = "visual" if source.name in KNOWN_FILES else "text"
        out.append((source.name, source, json.loads(truth_path.read_text()), group))
    return out


# ---------------------------------------------------------------- scoring


def _match(expected: list[dict], predicted: list) -> tuple[list[tuple[dict, object]], list[dict], list]:
    """Pair by (page, metric ID), then by (page, label). Returns (pairs, missed, extras)."""
    pairs: list[tuple[dict, object]] = []
    used_expected: set[int] = set()
    used_predicted: set[int] = set()
    passes = (
        lambda e, p: (e["page"], e["metric_id"]) == (p.page, p.metric_id),
        lambda e, p: (e["page"], e["document_label"]) == (p.page, p.document_label),
    )
    for same in passes:
        for i, e in enumerate(expected):
            if i in used_expected:
                continue
            for j, p in enumerate(predicted):
                if j not in used_predicted and same(e, p):
                    pairs.append((e, p))
                    used_expected.add(i)
                    used_predicted.add(j)
                    break
    misses = [e for i, e in enumerate(expected) if i not in used_expected]
    extras = [p for j, p in enumerate(predicted) if j not in used_predicted]
    return pairs, misses, extras


def _field_ok(field: str, e: dict, p) -> bool:
    if field == "metric_id":
        return p.metric_id == e["metric_id"]
    if field == "value":
        want = None if e["value"] is None else Decimal(e["value"])
        return p.value == want and (p.comparator or None) == (e["comparator"] or None)
    if field == "unit":
        return p.unit == e["unit"]
    if field == "measurement_date":
        return (p.measurement_date.isoformat() if p.measurement_date else None) == e["measurement_date"]
    return p.aggregation == e["aggregation"]


def _ratio(num: int, den: int) -> dict:
    return {"correct": num, "total": den, "accuracy": None if den == 0 else num / den}


def _flag_stats(tp: int, predicted: int, expected: int) -> dict:
    return {
        "true_positive": tp,
        "predicted": predicted,
        "expected": expected,
        "precision": None if predicted == 0 else tp / predicted,
        "recall": None if expected == 0 else tp / expected,
    }


def _chart_count(result: ExtractionResult) -> int:
    return sum(1 for c in result.candidates if "chart" in c.extraction_method)


def _chart_dropped(result: ExtractionResult) -> int:
    return 1 if CHART_NOTE in result.notes else 0


def _score_one(adapter: str, model_id: str | None, name: str, path: Path, truth: dict, extractor: Extractor) -> dict:
    expected = truth["candidates"]
    run = {"adapter": adapter, "model_id": model_id, "fixture": name, "expected": len(expected)}
    try:
        result = extractor.extract(path.read_bytes(), MEDIA_TYPES[path.suffix])
    except UnsupportedFormat as exc:
        if not expected:
            return {**run, "status": "unsupported", "detail": str(exc)}
        return {**run, "status": "error", "detail": f"UnsupportedFormat: {exc}", **_empty_scores(expected)}
    except Exception as exc:  # a failing adapter is a result, not a crash
        return {**run, "status": "error", "detail": f"{type(exc).__name__}: {exc}", **_empty_scores(expected)}

    predicted, _ = validate_candidates(result.candidates)
    pairs, misses, extras = _match(expected, predicted)
    fields = {f: _ratio(sum(_field_ok(f, e, p) for e, p in pairs), len(expected)) for f in FIELDS}
    tp = sum(len(set(e["flags"]) & set(p.flags)) for e, p in pairs)
    return {
        **run,
        "status": "scored",
        "predicted": len(predicted),
        "matched": len(pairs),
        "missed": len(misses),
        "hallucinated": len(extras),
        "chart_derived": _chart_count(result),
        "chart_regions_dropped": _chart_dropped(result),
        "fields": fields,
        "flags": _flag_stats(tp, sum(len(p.flags) for p in predicted), sum(len(e["flags"]) for e in expected)),
    }


def _empty_scores(expected: list[dict]) -> dict:
    return {
        "predicted": 0,
        "matched": 0,
        "missed": len(expected),
        "hallucinated": 0,
        "chart_derived": 0,
        "chart_regions_dropped": 0,
        "fields": {f: _ratio(0, len(expected)) for f in FIELDS},
        "flags": _flag_stats(0, 0, sum(len(e["flags"]) for e in expected)),
    }


def _totals(runs: list[dict]) -> list[dict]:
    totals = []
    for adapter in dict.fromkeys(r["adapter"] for r in runs):
        scored = [r for r in runs if r["adapter"] == adapter and r["status"] in ("scored", "error") and "fields" in r]
        if not scored:
            continue
        flags = [r["flags"] for r in scored]
        tp, pred, exp = (sum(f[k] for f in flags) for k in ("true_positive", "predicted", "expected"))
        totals.append(
            {
                "adapter": adapter,
                "model_id": scored[0]["model_id"],
                "fixtures": len(scored),
                "expected": sum(r["expected"] for r in scored),
                "fields": {
                    f: _ratio(sum(r["fields"][f]["correct"] for r in scored), sum(r["fields"][f]["total"] for r in scored))
                    for f in FIELDS
                },
                "flags": _flag_stats(tp, pred, exp),
                "hallucinated": sum(r["hallucinated"] for r in scored),
                "missed": sum(r["missed"] for r in scored),
                "chart_derived": sum(r["chart_derived"] for r in scored),
                "chart_regions_dropped": sum(r["chart_regions_dropped"] for r in scored),
            }
        )
    return totals


# ---------------------------------------------------------------- entry point


def run_eval(
    adapters: dict[str, Extractor],
    fixtures_dir: Path,
    *,
    live: bool = False,
    model_client: ModelClient | None = None,
    revision: str | None = None,
    now: datetime | None = None,
    model_id: str | None = None,
) -> EvalReport:
    fixtures_dir = Path(fixtures_dir)
    set_hash, files = fixture_set_hash(fixtures_dir)
    fixtures = _fixtures(fixtures_dir)
    group_of = {"pdf_text": "text", "fixture": "visual"}

    simulated_runs = [
        _score_one(adapter, None, name, path, truth, extractor)
        for adapter, extractor in adapters.items()
        for name, path, truth, group in fixtures
        if group_of.get(adapter) == group
    ]

    live_section: dict = {"heading": LIVE_HEADING, "status": "skipped", "runs": [], "totals": []}
    if not live:
        live_section["reason"] = "live run not requested (pass --live)"
    elif model_client is None or not model_client.has_credential:
        live_section["reason"] = "no model credential configured"
    else:
        model = model_id or Settings.from_env().model
        vision = VisionExtractor(model_client, model)
        live_section.update(status="run", model_id=model)
        live_section["runs"] = [
            _score_one("vision_llm", model, name, path, truth, vision)
            for name, path, truth, group in fixtures
            if group == "visual"
        ]
        live_section["totals"] = _totals(live_section["runs"])

    simulated = {"heading": SIMULATED_HEADING, "runs": simulated_runs, "totals": _totals(simulated_runs)}
    chart_total = sum(r.get("chart_derived", 0) for r in simulated_runs + live_section["runs"])
    return EvalReport(
        {
            "generated_at": (now or datetime.now(timezone.utc)).astimezone(timezone.utc).isoformat(),
            "revision": revision or code_revision(),
            "fixture_set_hash": set_hash,
            "fixture_files": files,
            "definitions": DEFINITIONS,
            "simulated": simulated,
            "live": live_section,
            "chart_derived_total": chart_total,
            "chart_regions_dropped_total": sum(
                r.get("chart_regions_dropped", 0) for r in simulated_runs + live_section["runs"]
            ),
        }
    )


# ---------------------------------------------------------------- rendering


def _pct(r: dict) -> str:
    return "n/a" if r["accuracy"] is None else f"{r['accuracy'] * 100:.1f}% ({r['correct']}/{r['total']})"


def _rate(x: float | None) -> str:
    return "n/a" if x is None else f"{x * 100:.1f}%"


def _table(rows: list[dict], first: list[tuple[str, str]]) -> list[str]:
    head = [h for h, _ in first] + ["metric ID", "value", "unit", "date", "aggregation",
                                    "flag precision", "flag recall", "missed", "hallucinated", "chart-derived"]
    lines = ["| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
    for r in rows:
        cells = [str(r.get(k) if r.get(k) is not None else "-") for _, k in first]
        cells += [_pct(r["fields"][f]) for f in FIELDS]
        cells += [_rate(r["flags"]["precision"]), _rate(r["flags"]["recall"]),
                  str(r["missed"]), str(r["hallucinated"]), str(r["chart_derived"])]
        lines.append("| " + " | ".join(cells) + " |")
    return lines


def _section(section: dict) -> list[str]:
    lines = []
    scored = [r for r in section["runs"] if "fields" in r]
    if section["totals"]:
        lines += ["### Per adapter", ""] + _table(section["totals"], [("adapter", "adapter"), ("model ID", "model_id")]) + [""]
    if scored:
        lines += ["### Per fixture", ""] + _table(scored, [("adapter", "adapter"), ("model ID", "model_id"), ("fixture", "fixture")]) + [""]
    for r in section["runs"]:
        if r["status"] == "unsupported":
            lines.append(f"- {r['fixture']} ({r['adapter']}): unsupported, as expected (no ground-truth candidates). {r['detail']}")
        elif r["status"] == "error":
            lines.append(f"- {r['fixture']} ({r['adapter']}): adapter error, scored as all missed. {r['detail']}")
    return lines + [""] if section["runs"] else lines


def _render_markdown(d: dict) -> str:
    out = [
        "# Extraction eval", "",
        f"- Generated: {d['generated_at']}",
        f"- Code revision: {d['revision']}",
        f"- Fixture-set hash (SHA-256): {d['fixture_set_hash']}",
        f"- Chart-derived candidates (must be 0): {d['chart_derived_total']}",
        f"- Chart regions dropped (informational): {d['chart_regions_dropped_total']}",
        "", "Definitions: " + d["definitions"], "",
        f"## {d['simulated']['heading']}", "",
        "Fixture-adapter rows replay ground truth and say nothing about reading real pages. "
        "pdf_text rows read the real text layer of synthetic PDFs.", "",
    ]
    out += _section(d["simulated"])
    live = d["live"]
    if live["status"] == "skipped":
        out += [f"{live['heading']}: skipped — {live['reason']}", ""]
    else:
        out += [f"## {live['heading']} ({live['model_id']})", ""] + _section(live)
    return "\n".join(out).rstrip() + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="plait.eval", description="Score extraction against synthetic ground truth.")
    parser.add_argument("--live", action="store_true", help="also run the vision model (needs a credential)")
    parser.add_argument("--out", type=Path, default=REPO_ROOT / "api" / "eval-reports", help="report directory")
    args = parser.parse_args(argv)

    client = None
    if args.live:
        load_env_file()
        from plait.model_client import get_model_client

        client = get_model_client(Settings.from_env())
    report = run_eval(default_adapters(), FIXTURE_DIR, live=args.live, model_client=client)

    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "extraction-eval.json").write_text(report.to_json())
    markdown = report.to_markdown()
    (args.out / "extraction-eval.md").write_text(markdown)
    print(markdown)
    return 1 if report.chart_count > 0 else 0


if __name__ == "__main__":
    sys.exit(main())
