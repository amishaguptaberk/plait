"""Read lab-panel rows from a PDF's native text layer."""

import re
import threading
import unicodedata

import pypdfium2 as pdfium

from plait.extraction.types import (
    ExtractionResult,
    RawCandidate,
    UnreadableDocument,
    UnsupportedFormat,
)

HEADER_MARKER = "PLAIT SYNTHETIC LAB PANEL"

# PDFium is not thread-safe.
_PDFIUM_LOCK = threading.Lock()

_REF_RE = re.compile(r"\s*\(ref [^)]*\)$")
_VALUE_TOKEN_RE = re.compile(r"^((<=|>=|<|>)?\d+(\.\d+)?|[#?]+(\.[#?]+)?)$")
_COLLECTED_RE = re.compile(r"^Collected:\s*(.*)$")
_FORMAT_RE = re.compile(r"^Date format:\s*(\S+)$", re.IGNORECASE)


def _normalise(line: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", line).split())


def read_pages(data: bytes) -> list[list[str]]:
    """Text lines per page, whitespace-normalised. Raises UnreadableDocument if unopenable."""
    with _PDFIUM_LOCK:
        try:
            pdf = pdfium.PdfDocument(data)
        except Exception as exc:
            raise UnreadableDocument("the PDF could not be opened") from exc
        try:
            pages = []
            for i in range(len(pdf)):
                page = pdf[i]
                textpage = page.get_textpage()
                try:
                    text = textpage.get_text_bounded() if textpage.count_chars() else ""
                finally:
                    textpage.close()
                    page.close()
                pages.append([_normalise(line) for line in text.splitlines()])
            return pages
        except Exception as exc:
            raise UnreadableDocument("the PDF text could not be read") from exc
        finally:
            pdf.close()


def count_pages(data: bytes) -> int | None:
    """Page count, or None if the file cannot be opened as a PDF."""
    with _PDFIUM_LOCK:
        try:
            pdf = pdfium.PdfDocument(data)
        except Exception:
            return None
        try:
            return len(pdf)
        finally:
            pdf.close()


def _row(line: str) -> tuple[str, str, str | None] | None:
    """(label, value_text, unit_text) for a result row, else None."""
    if not _REF_RE.search(line):
        return None
    tokens = _REF_RE.sub("", line).split()
    for i, token in enumerate(tokens):
        if i > 0 and _VALUE_TOKEN_RE.match(token):
            unit = " ".join(tokens[i + 1 :]) or None
            return " ".join(tokens[:i]), token, unit
    return None


class PdfTextExtractor:
    def extract(self, data: bytes, media_type: str) -> ExtractionResult:
        pages = read_pages(data)
        if not pages or not any(HEADER_MARKER == line for line in pages[0]):
            raise UnsupportedFormat("not a recognised lab-panel PDF with a text layer")
        candidates: list[RawCandidate] = []
        for page_no, lines in enumerate(pages, start=1):
            collected = declared = None
            for line in lines:
                if m := _COLLECTED_RE.match(line):
                    collected = m.group(1).strip() or None
                elif m := _FORMAT_RE.match(line):
                    declared = m.group(1).upper()
            for position, line in enumerate(lines):
                parsed = _row(line)
                if parsed is None:
                    continue
                label, value_text, unit_text = parsed
                candidates.append(
                    RawCandidate(
                        page=page_no,
                        line_position=position,
                        label=label,
                        value_text=value_text,
                        unit_text=unit_text,
                        date_text=collected,
                        date_format=declared,
                        source_text=line,
                        extraction_method="pdf_text",
                    )
                )
        return ExtractionResult(candidates)
