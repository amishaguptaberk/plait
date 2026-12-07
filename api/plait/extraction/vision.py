"""Visual extraction: each page image goes to the configured model with a strict schema.

The model's answer is only a list of printed readings, as text. It goes through the same
server-side validation as every other extractor, and nothing missing is filled in here:
a date, unit or value that the model does not return stays null and is flagged.
"""

import base64
import io
import time
from typing import Callable

import pypdfium2 as pdfium
from PIL import Image, ImageOps

from plait.extraction.pdf_text import _PDFIUM_LOCK
from plait.extraction.types import (
    ExtractionResult,
    RawCandidate,
    TransientExtractorError,
    UnreadableDocument,
    UnsupportedFormat,
)
from plait.model_client import ModelBadResponse, ModelClient, ModelTransientError

CHART_NOTE = "chart region not extracted"
MAX_LONG_EDGE = 2576  # the model's image limit
RENDER_LONG_EDGE = 2500
MAX_PAGES = 10
MAX_TOKENS = 16000  # adaptive thinking counts toward this
# No new page is started after this many seconds: every call is bounded by the client's
# request timeout, so a document always finishes well inside the worker lease.
TIME_BUDGET_SECONDS = 240.0

_FIELDS = {
    "label": (str,),
    "raw_value_text": (str,),
    "unit_text": (str, type(None)),
    "raw_date_text": (str, type(None)),
    "page": (int,),
    "source_text": (str,),
    "from_chart": (bool,),
}

VISION_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["readings"],
    "properties": {
        "readings": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": list(_FIELDS),
                "properties": {
                    "label": {"type": "string"},
                    "raw_value_text": {"type": "string"},
                    "unit_text": {"type": ["string", "null"]},
                    "raw_date_text": {"type": ["string", "null"]},
                    "page": {"type": "integer"},
                    "source_text": {"type": "string"},
                    "from_chart": {"type": "boolean"},
                },
            },
        }
    },
}

SYSTEM_PROMPT = (
    "You read one page of a health document image. Extract only readings that are printed on "
    "the page as text: a label, its value, its unit and its date. Copy every text field exactly "
    "as printed; do not reformat dates, convert units or correct values. Set from_chart to true "
    "for anything you read off a plot, curve or graph. Never infer a missing value, unit or "
    "date: return null for unit_text or raw_date_text when it is not printed. source_text is the "
    "printed line the reading came from."
)


def _png(image: Image.Image) -> bytes:
    buf = io.BytesIO()
    image.save(buf, "PNG")
    return buf.getvalue()


def _image_block(media_type: str, data: bytes) -> dict:
    return {
        "type": "image",
        "source": {"type": "base64", "media_type": media_type, "data": base64.b64encode(data).decode()},
    }


def _page_images_from_image(data: bytes) -> list[tuple[str, bytes]]:
    """Always decode and re-encode the pixels, so EXIF and PNG text metadata never leave."""
    try:
        image = Image.open(io.BytesIO(data))
        image.load()
        image = ImageOps.exif_transpose(image).convert("RGB")
    except Exception as exc:
        raise UnreadableDocument("the image could not be opened") from exc
    if max(image.size) > MAX_LONG_EDGE:
        image.thumbnail((MAX_LONG_EDGE, MAX_LONG_EDGE))
    return [("image/png", _png(image))]


def _page_images_from_pdf(data: bytes) -> list[tuple[str, bytes]]:
    with _PDFIUM_LOCK:
        try:
            pdf = pdfium.PdfDocument(data)
        except Exception as exc:
            raise UnreadableDocument("the PDF could not be opened") from exc
        try:
            if len(pdf) > MAX_PAGES:
                raise UnsupportedFormat(f"more than {MAX_PAGES} pages cannot be read visually")
            out = []
            for i in range(len(pdf)):
                page = pdf[i]
                try:
                    width, height = page.get_size()
                    scale = RENDER_LONG_EDGE / max(width, height)
                    out.append(("image/png", _png(page.render(scale=scale).to_pil().convert("RGB"))))
                finally:
                    page.close()
            return out
        except (UnsupportedFormat, UnreadableDocument):
            raise
        except Exception as exc:
            raise UnreadableDocument("the PDF pages could not be rendered") from exc
        finally:
            pdf.close()


def _check_reading(item: object, page_no: int) -> dict:
    if not isinstance(item, dict) or set(item) != set(_FIELDS):
        raise TransientExtractorError("model response does not match the schema")
    for key, types in _FIELDS.items():
        value = item[key]
        if not isinstance(value, types) or (types == (int,) and isinstance(value, bool)):
            raise TransientExtractorError("model response does not match the schema")
    if item["page"] != page_no:
        raise TransientExtractorError("model response names a page that was not sent")
    return item


def _check_response(response: object, page_no: int) -> list[dict]:
    if not isinstance(response, dict) or set(response) != {"readings"} or not isinstance(response["readings"], list):
        raise TransientExtractorError("model response does not match the schema")
    return [_check_reading(item, page_no) for item in response["readings"]]


class VisionExtractor:
    def __init__(self, client: ModelClient, model_id: str, clock: Callable[[], float] = time.monotonic):
        self._client = client
        self._model_id = model_id
        self._clock = clock

    def extract(self, data: bytes, media_type: str) -> ExtractionResult:
        if media_type == "application/pdf":
            images = _page_images_from_pdf(data)
        else:
            images = _page_images_from_image(data)
        started = self._clock()
        candidates: list[RawCandidate] = []
        notes: list[str] = []
        for page_no, (image_type, image_data) in enumerate(images, start=1):
            if self._clock() - started > TIME_BUDGET_SECONDS:
                raise TransientExtractorError("visual extraction ran out of time")
            readings = self._read_page(image_type, image_data, page_no, len(images))
            position = 0
            for r in readings:
                if r["from_chart"]:
                    if CHART_NOTE not in notes:
                        notes.append(CHART_NOTE)
                    continue
                candidates.append(
                    RawCandidate(
                        page=page_no,
                        line_position=position,
                        label=r["label"],
                        value_text=r["raw_value_text"],
                        unit_text=r["unit_text"],
                        date_text=r["raw_date_text"],
                        date_format=None,
                        source_text=r["source_text"],
                        extraction_method="vision_llm",
                        model_id=self._model_id,
                    )
                )
                position += 1
        return ExtractionResult(candidates, notes)

    def _read_page(self, image_type: str, image_data: bytes, page_no: int, total: int) -> list[dict]:
        messages = [
            {
                "role": "user",
                "content": [
                    _image_block(image_type, image_data),
                    {"type": "text", "text": f"This is page {page_no} of {total}. Extract the printed readings."},
                ],
            }
        ]
        try:
            response = self._client.structured(
                system=SYSTEM_PROMPT, messages=messages, schema=VISION_SCHEMA, max_tokens=MAX_TOKENS
            )
        except (ModelBadResponse, ModelTransientError) as exc:
            raise TransientExtractorError(str(exc)) from exc
        return _check_response(response, page_no)
