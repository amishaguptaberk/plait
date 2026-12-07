"""Picks the extractor for a document: text-layer lab PDFs read their text, images and PDFs
without a text layer go to the visual path."""

from plait.extraction.pdf_text import PdfTextExtractor, read_pages
from plait.extraction.types import ExtractionResult, Extractor, UnsupportedFormat

IMAGE_TYPES = ("image/png", "image/jpeg")


class RoutingExtractor:
    def __init__(self, visual: Extractor | None = None) -> None:
        from plait.extraction.fixture_adapter import FixtureExtractor

        self._pdf_text = PdfTextExtractor()
        self._visual = visual or FixtureExtractor()

    def extract(self, data: bytes, media_type: str) -> ExtractionResult:
        if media_type == "application/pdf":
            if not any(line for lines in read_pages(data) for line in lines):
                return self._visual.extract(data, media_type)
            return self._pdf_text.extract(data, media_type)
        if media_type in IMAGE_TYPES:
            return self._visual.extract(data, media_type)
        raise UnsupportedFormat(f"unsupported media type {media_type}")
