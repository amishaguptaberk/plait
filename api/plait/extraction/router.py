"""Picks the extractor for a document. A4 adds its visual path next to the PDF one."""

from plait.extraction.pdf_text import PdfTextExtractor
from plait.extraction.types import ExtractionResult, UnsupportedFormat

IMAGE_TYPES = ("image/png", "image/jpeg")


class RoutingExtractor:
    def __init__(self) -> None:
        self._pdf_text = PdfTextExtractor()

    def extract(self, data: bytes, media_type: str) -> ExtractionResult:
        if media_type == "application/pdf":
            return self._pdf_text.extract(data, media_type)
        if media_type in IMAGE_TYPES:
            raise UnsupportedFormat("Image support arrives with A4")
        raise UnsupportedFormat(f"unsupported media type {media_type}")
