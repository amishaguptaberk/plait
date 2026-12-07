from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from typing import Protocol


class TransientExtractorError(Exception):
    """A failure worth retrying (timeout, upstream error)."""


class UnsupportedFormat(Exception):
    """The document is not something any extractor handles. Never retried."""


class UnreadableDocument(Exception):
    """The file cannot be opened. Never retried."""


class SimulatedExtractorUnknownDocument(Exception):
    """The labeled fixture adapter was given a file it has no ground truth for. Never retried."""


@dataclass(frozen=True)
class RawCandidate:
    """What an extractor read, as text, before validation. Nothing here is guessed."""

    page: int
    line_position: int
    label: str
    value_text: str | None
    unit_text: str | None
    date_text: str | None
    date_format: str | None  # a format the page declares, e.g. "MM/DD/YYYY"; None if undeclared
    source_text: str
    extraction_method: str
    model_id: str | None = None
    simulated: bool = False


@dataclass(frozen=True)
class ExtractionResult:
    candidates: list[RawCandidate]
    notes: list[str] = field(default_factory=list)
    simulated: bool = False


@dataclass(frozen=True)
class ValidatedCandidate:
    page: int
    line_position: int
    metric_id: str
    document_label: str
    value: Decimal | None
    comparator: str | None
    unit: str | None
    measurement_date: date | None
    raw_date_text: str | None
    aggregation: str
    source_text: str
    extraction_method: str
    model_id: str | None
    flags: list[str]
    simulated: bool = False


class Extractor(Protocol):
    def extract(self, data: bytes, media_type: str) -> ExtractionResult: ...
