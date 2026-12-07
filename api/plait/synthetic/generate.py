"""Deterministic synthetic lab-panel PDFs, each with a ground-truth file beside it.

    uv run python -m plait.synthetic.generate [output_dir]

The truth files are built from the row specs below, never by reading the PDFs back.
"""

import io
import json
import sys
from dataclasses import dataclass
from pathlib import Path

from reportlab.lib.pagesizes import letter
from reportlab.pdfgen.canvas import Canvas

DEFAULT_DIR = Path(__file__).resolve().parents[2] / "fixtures" / "synthetic"
STAMP = "SYNTHETIC DEMO, not a real medical record"
MARKER = "PLAIT SYNTHETIC LAB PANEL"


@dataclass(frozen=True)
class Row:
    metric_id: str
    label: str
    value: str  # as printed
    unit: str | None
    ref: str
    flags: tuple[str, ...] = ()


def _r(metric_id, label, value, unit, ref, flags=()):
    return Row(metric_id, label, value, unit, ref, tuple(flags))


def _panel(values: list[str]) -> list[list[Row]]:
    v = values
    return [
        [
            _r("hemoglobin", "Hemoglobin", v[0], "g/dL", "12.0-15.5"),
            _r("hematocrit", "Hematocrit", v[1], "%", "36.0-46.0"),
            _r("wbc", "WBC", v[2], "10^3/uL", "4.0-11.0"),
            _r("platelets", "Platelets", v[3], "10^3/uL", "150-400"),
            _r("ferritin", "Ferritin", v[4], "ng/mL", "15-150"),
            _r("vitamin_d_25oh", "Vitamin D, 25-OH", v[5], "ng/mL", "30-100"),
        ],
        [
            _r("total_cholesterol", "Total Cholesterol", v[6], "mg/dL", "0-200"),
            _r("ldl", "LDL Cholesterol", v[7], "mg/dL", "0-100"),
            _r("hdl", "HDL Cholesterol", v[8], "mg/dL", "50-100"),
            _r("triglycerides", "Triglycerides", v[9], "mg/dL", "0-150"),
            _r("hba1c", "HbA1c", v[10], "%", "4.0-5.6"),
            _r("tsh", "TSH", v[11], "mIU/L", "0.4-4.0"),
        ],
    ]


PANEL_1 = _panel(["13.8", "41.2", "6.4", "245", "42", "24", "192", "118", "54", "101", "5.4", "2.1"])
PANEL_2 = _panel(["13.5", "40.6", "6.9", "251", "58", "33", "185", "109", "57", "94", "5.3", "1.9"])


def _edge_panel() -> list[list[Row]]:
    pages = _panel(["13.1", "39.0", "7.2", "233", "42", "24", "201", "122", "49", "133", "5.6", "2.4"])
    p1, p2 = pages

    def swap(rows, i, **changes):
        rows[i] = Row(**{**rows[i].__dict__, **changes})

    swap(p1, 1, value="##.#", flags=("unreadable_value",))  # hematocrit printed unreadably
    swap(p1, 4, unit=None, flags=("missing_unit",))  # ferritin with no unit
    swap(p2, 5, value="<0.5")  # TSH below the reporting limit
    return pages


# name -> (collection date as printed, pages of rows)
DOCUMENTS = {
    "lab_panel_1": ("2026-09-15", PANEL_1),
    "lab_panel_2": ("2026-11-17", PANEL_2),
    "lab_panel_edge": ("03/04/2026", _edge_panel()),
}


def _build_pdf(pages: list[list[str]]) -> bytes:
    buf = io.BytesIO()
    c = Canvas(buf, pagesize=letter, invariant=1, pageCompression=0)
    c.setTitle("Synthetic lab panel")
    c.setAuthor("")
    c.setCreator("plait-synthetic")
    for lines in pages:
        c.setFont("Helvetica", 11)
        y = 740
        for line in lines:
            c.drawString(54, y, line)  # one drawString per line: one extracted line per row
            y -= 22
        c.showPage()
    c.save()
    return buf.getvalue()


def _row_line(row: Row) -> str:
    parts = [f"{row.label:<22}", f"{row.value:>8}"]
    parts.append(f"  {row.unit:<10}" if row.unit else " " * 12)
    parts.append(f"(ref {row.ref})")
    return "".join(parts)


def _page_header(collected: str, page_no: int, total: int) -> list[str]:
    return [
        MARKER,
        STAMP,
        f"Patient: Demo Member (page {page_no} of {total})",
        f"Collected: {collected}",
        "Test                      Result  Unit        Reference",
    ]


def _normalised(line: str) -> str:
    return " ".join(line.split())


def _is_iso(text: str) -> bool:
    return len(text) == 10 and text[4] == "-" and text[7] == "-"


def build_document(collected: str, pages: list[list[Row]]) -> tuple[bytes, dict]:
    page_lines: list[list[str]] = []
    candidates = []
    for page_no, rows in enumerate(pages, start=1):
        lines = _page_header(collected, page_no, len(pages))
        for row in rows:
            line = _row_line(row)
            flags = list(row.flags)
            if not _is_iso(collected):
                flags.append("ambiguous_date")
            candidates.append(
                {
                    "page": page_no,
                    "line_position": len(lines),
                    "metric_id": row.metric_id,
                    "document_label": row.label,
                    "value": None if "unreadable_value" in row.flags else row.value.lstrip("<"),
                    "comparator": "<" if row.value.startswith("<") else None,
                    "unit": row.unit,
                    "measurement_date": collected if _is_iso(collected) else None,
                    "raw_date_text": None if _is_iso(collected) else collected,
                    "aggregation": "single_value",
                    "source_text": _normalised(line),
                    "extraction_method": "pdf_text",
                    "model_id": None,
                    "review_status": "pending",
                    "flags": sorted(flags),
                }
            )
            lines.append(line)
        page_lines.append(lines)
    truth = {"page_count": len(pages), "candidates": candidates}
    return _build_pdf(page_lines), truth


def build_not_a_lab() -> bytes:
    return _build_pdf(
        [[STAMP, "Visit summary", "Collected: 2026-09-15", "Follow up in six months."]]
    )


def generate_all(out_dir: Path = DEFAULT_DIR) -> list[Path]:
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    written = []
    for name, (collected, pages) in DOCUMENTS.items():
        pdf, truth = build_document(collected, pages)
        (out_dir / f"{name}.pdf").write_bytes(pdf)
        (out_dir / f"{name}.truth.json").write_text(
            json.dumps(truth, indent=2, sort_keys=True) + "\n"
        )
        written += [out_dir / f"{name}.pdf", out_dir / f"{name}.truth.json"]
    (out_dir / "not_a_lab.pdf").write_bytes(build_not_a_lab())
    (out_dir / "not_a_lab.truth.json").write_text(
        json.dumps({"page_count": 1, "candidates": []}, indent=2, sort_keys=True) + "\n"
    )
    written += [out_dir / "not_a_lab.pdf", out_dir / "not_a_lab.truth.json"]
    return written


if __name__ == "__main__":
    for path in generate_all(Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_DIR):
        print(f"wrote {path}")
