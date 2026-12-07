"""Deterministic synthetic lab-panel PDFs and scan images, each with a ground-truth file.

    uv run python -m plait.synthetic.generate [output_dir]

The truth files are built from the row specs below, never by reading the files back.
Images are drawn with Pillow's bundled font and seeded noise; the pinned Pillow version
keeps the bytes stable.
"""

import io
import json
import random
import sys
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.pagesizes import letter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas

DEFAULT_DIR = Path(__file__).resolve().parents[2] / "fixtures" / "synthetic"
STAMP = "SYNTHETIC DEMO, not a real medical record"
MARKER = "PLAIT SYNTHETIC LAB PANEL"


PAGE_PX = (1275, 1650)  # US letter at 150 dpi
JPEG_ROTATION_DEGREES = 1.5  # a scan is never perfectly straight; never more than 2
STAMP_BAND = (0.0, 0.015, 1.0, 0.07)  # fractions of the page where the stamp is drawn
NOISE_SEED = 20261002
DEXA_DATE = "2026-10-02"
DEXA_ROWS = (  # metric_id, label, value, unit, printed line
    ("body_fat_percent", "Body fat", "34.2", "%", "Body fat: 34.2 %"),
    ("lean_mass", "Lean mass", "98.6", "lb", "Lean mass: 98.6 lb"),
    ("bmd_t_score", "Total BMD T-score", "-1.1", "T-score", "Total BMD T-score: -1.1 T-score"),
)
# An unlabeled body-composition curve: no numbers, so nothing on it can be a reading.
CURVE_POINTS = [(120, 1480), (260, 1430), (400, 1445), (540, 1360), (680, 1385), (820, 1290),
                (960, 1310), (1100, 1230)]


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


def _font(size: int):
    return ImageFont.load_default(size=size)


def _blank_page() -> tuple[Image.Image, ImageDraw.ImageDraw]:
    img = Image.new("RGB", PAGE_PX, (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((60, 55), STAMP, font=_font(30), fill=(0, 0, 0))
    return img, draw


def _png_bytes(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.save(buf, "PNG", optimize=False)
    return buf.getvalue()


def _truth_candidate(position: int, metric_id: str, label: str, value: str, unit: str, date: str,
                     aggregation: str, source: str, method: str = "fixture") -> dict:
    return {
        "page": 1,
        "line_position": position,
        "metric_id": metric_id,
        "document_label": label,
        "value": value,
        "comparator": None,
        "unit": unit,
        "measurement_date": date,
        "raw_date_text": None,
        "aggregation": aggregation,
        "source_text": source,
        "extraction_method": method,
        "model_id": None,
        "review_status": "pending",
        "simulated": True,
        "flags": [],
    }


def build_dexa_png() -> tuple[bytes, dict]:
    img, draw = _blank_page()
    draw.text((60, 160), "DEXA BODY COMPOSITION REPORT", font=_font(48), fill=(0, 0, 0))
    draw.text((60, 250), f"Scan date: {DEXA_DATE}", font=_font(34), fill=(0, 0, 0))
    y = 340
    for _metric, _label, _value, _unit, line in DEXA_ROWS:
        draw.text((60, y), line, font=_font(34), fill=(0, 0, 0))
        y += 64
    draw.rectangle((100, 1180, 1180, 1500), outline=(0, 0, 0), width=3)
    draw.line(CURVE_POINTS, fill=(0, 0, 0), width=5)
    truth = {
        "page_count": 1,
        "candidates": [
            _truth_candidate(i, m, label, value, unit, DEXA_DATE, "scan_result", line)
            for i, (m, label, value, unit, line) in enumerate(DEXA_ROWS)
        ],
    }
    return _png_bytes(img), truth


def build_image_only_pdf(png: bytes) -> bytes:
    buf = io.BytesIO()
    c = Canvas(buf, pagesize=letter, invariant=1, pageCompression=0)
    c.setTitle("Synthetic scan")
    c.setAuthor("")
    c.setCreator("plait-synthetic")
    c.drawImage(ImageReader(io.BytesIO(png)), 0, 0, width=letter[0], height=letter[1])
    c.showPage()
    c.save()
    return buf.getvalue()


def build_scanned_lab_jpeg(collected: str, pages: list[list[Row]]) -> tuple[bytes, dict]:
    img, draw = _blank_page()
    draw.text((60, 140), "LAB PANEL (SCANNED COPY)", font=_font(40), fill=(0, 0, 0))
    draw.text((60, 210), f"Collected: {collected}", font=_font(30), fill=(0, 0, 0))
    y = 290
    candidates = []
    for row in [r for page in pages for r in page]:
        line = _normalised(_row_line(row))
        draw.text((60, y), line, font=_font(30), fill=(0, 0, 0))
        candidates.append(
            _truth_candidate(len(candidates), row.metric_id, row.label, row.value, row.unit, collected,
                             "single_value", line)
        )
        y += 52
    img = img.rotate(JPEG_ROTATION_DEGREES, resample=Image.Resampling.BICUBIC, fillcolor=(255, 255, 255))
    noise = Image.frombytes("L", img.size, random.Random(NOISE_SEED).randbytes(img.size[0] * img.size[1]))
    img = Image.blend(img, noise.convert("RGB"), 0.06)
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=85, optimize=False, progressive=False)
    return buf.getvalue(), {"page_count": 1, "candidates": candidates}


def _write_truth(path: Path, truth: dict) -> None:
    path.write_text(json.dumps(truth, indent=2, sort_keys=True) + "\n")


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

    png, dexa_truth = build_dexa_png()
    collected, panel_1 = DOCUMENTS["lab_panel_1"]
    jpeg, scan_truth = build_scanned_lab_jpeg(collected, panel_1)
    for name, data, truth in (
        ("dexa_report.png", png, dexa_truth),
        ("dexa_report_scan.pdf", build_image_only_pdf(png), dexa_truth),
        ("lab_panel_1_scan.jpg", jpeg, scan_truth),
    ):
        (out_dir / name).write_bytes(data)
        truth_path = out_dir / (name.rsplit(".", 1)[0] + ".truth.json")
        _write_truth(truth_path, truth)
        written += [out_dir / name, truth_path]
    return written


if __name__ == "__main__":
    for path in generate_all(Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_DIR):
        print(f"wrote {path}")
