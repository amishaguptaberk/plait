"""Labeled stand-in used when no model credential is configured.

It serves ground truth only for the known synthetic image files, matched by SHA-256 of the
file bytes. Every candidate and the document are marked simulated. Any other file fails with
SimulatedExtractorUnknownDocument; nothing is ever read from the page.
"""

import hashlib
import json
from functools import lru_cache
from pathlib import Path

from plait.extraction.types import ExtractionResult, RawCandidate, SimulatedExtractorUnknownDocument

FIXTURE_DIR = Path(__file__).resolve().parents[2] / "fixtures" / "synthetic"
KNOWN_FILES = ("dexa_report.png", "dexa_report_scan.pdf", "lab_panel_1_scan.jpg")


@lru_cache(maxsize=1)
def _truth_by_sha256() -> dict[str, Path]:
    known = {}
    for name in KNOWN_FILES:
        path = FIXTURE_DIR / name
        if path.is_file():
            known[hashlib.sha256(path.read_bytes()).hexdigest()] = path.with_name(name.rsplit(".", 1)[0] + ".truth.json")
    return known


class FixtureExtractor:
    def extract(self, data: bytes, media_type: str) -> ExtractionResult:
        truth_path = _truth_by_sha256().get(hashlib.sha256(data).hexdigest())
        if truth_path is None:
            raise SimulatedExtractorUnknownDocument("no simulated ground truth for this document")
        truth = json.loads(truth_path.read_text())["candidates"]
        candidates = [
            RawCandidate(
                page=t["page"],
                line_position=t["line_position"],
                label=t["document_label"],
                value_text=None if t["value"] is None else (t["comparator"] or "") + t["value"],
                unit_text=t["unit"],
                date_text=t["measurement_date"] or t["raw_date_text"],
                date_format=None,
                source_text=t["source_text"],
                extraction_method="fixture",
                simulated=True,
            )
            for t in truth
        ]
        return ExtractionResult(candidates, simulated=True)
