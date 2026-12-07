import base64
import hashlib
import io
import json
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

import httpx2
import psycopg
import pytest
from PIL import Image
from PIL.PngImagePlugin import PngInfo

from plait.extraction.router import RoutingExtractor
from plait.extraction.types import ExtractionResult
from plait.extraction.vision import VisionExtractor
from plait.model_client import (
    GatewayModelClient,
    ModelBadResponse,
    NoCredentialClient,
    ScriptedModelClient,
)
from plait.seed import DIANE_ID
from plait.settings import Settings
from plait.synthetic.generate import (
    JPEG_ROTATION_DEGREES,
    STAMP,
    STAMP_BAND,
    generate_all,
)
from plait.worker import process_pending_jobs
from tests.test_documents_upload import FIXTURES, upload

pytestmark = pytest.mark.usefixtures("clean_documents")

MODEL = "test-model-1"
NEW_FIXTURES = ["dexa_report.png", "dexa_report_scan.pdf", "lab_panel_1_scan.jpg"]
CTYPES = {".png": "image/png", ".pdf": "application/pdf", ".jpg": "image/jpeg"}


@pytest.fixture(autouse=True)
def model_id(monkeypatch):
    monkeypatch.setenv("PLAIT_MODEL", MODEL)


def soon() -> datetime:
    return datetime.now(timezone.utc) + timedelta(seconds=2)


def upload_fixture(client, name="dexa_report.png", **kw):
    r = upload(client, name=name, source=name, ctype=CTYPES[Path(name).suffix], **kw)
    assert r.status_code == 201
    return r.json()["id"]


def doc_of(client, doc_id):
    return client.get(f"/api/documents/{doc_id}").json()


def candidates_of(client, doc_id):
    return client.get(f"/api/documents/{doc_id}/candidates").json()["candidates"]


def reading(label, value, unit, date="2026-10-02", source=None, page=1, chart=False):
    return {
        "label": label, "raw_value_text": value, "unit_text": unit, "raw_date_text": date,
        "page": page, "source_text": source if source is not None else f"{label} {value} {unit or ''}".strip(),
        "from_chart": chart,
    }


def dexa_response(**overrides):
    rows = [
        reading("Body fat", "34.2", "%"),
        reading("Lean mass", "98.6", "lb"),
        reading("Total BMD T-score", "-1.1", "T-score"),
    ]
    return {"readings": rows}


def unknown_png() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (64, 48), (200, 30, 30)).save(buf, "PNG")
    return buf.getvalue()


def two_page_image_pdf() -> bytes:
    pages = [Image.new("RGB", (200, 260), c) for c in ((255, 255, 255), (240, 240, 240))]
    buf = io.BytesIO()
    pages[0].save(buf, "PDF", save_all=True, append_images=pages[1:])
    return buf.getvalue()


# -- fixture adapter (no credential) ----------------------------------------------------


def test_no_credential_dexa_png_gives_labeled_simulated_fixture_candidates(diane_client, store, database_url):
    doc_id = upload_fixture(diane_client)
    assert process_pending_jobs(database_url, store=store, model_client=NoCredentialClient()) == 1
    doc = doc_of(diane_client, doc_id)
    assert doc["state"] == "ready_for_review" and doc["simulated"] is True
    got = candidates_of(diane_client, doc_id)
    assert [(c["metric_id"], c["value"], c["unit"]) for c in got] == [
        ("body_fat_percent", 34.2, "%"),
        ("lean_mass", 98.6, "lb"),
        ("bmd_t_score", -1.1, "T-score"),
    ]
    for c in got:
        assert c["extraction_method"] == "fixture" and c["simulated"] is True
        assert c["model_id"] is None
        assert c["measurement_date"] == "2026-10-02" and c["aggregation"] == "scan_result"
        assert c["flags"] == []


def test_no_credential_unknown_png_fails_simulated_extractor_unknown_document(diane_client, store, database_url):
    r = upload(diane_client, data=unknown_png(), name="mystery.png", ctype="image/png")
    process_pending_jobs(database_url, store=store, model_client=NoCredentialClient())
    doc = doc_of(diane_client, r.json()["id"])
    assert (doc["state"], doc["failure_reason"], doc["attempts"]) == (
        "failed", "simulated_extractor_unknown_document", 1,
    )
    assert candidates_of(diane_client, r.json()["id"]) == []


def test_default_worker_without_configured_credential_uses_the_fixture_adapter(diane_client, store, database_url):
    doc_id = upload_fixture(diane_client)
    process_pending_jobs(database_url, store=store)  # PLAIT_LLM_AUTH_TOKEN is empty in tests
    assert {c["extraction_method"] for c in candidates_of(diane_client, doc_id)} == {"fixture"}


def test_image_only_dexa_pdf_routes_visual_and_returns_the_same_fixture_candidates(diane_client, store, database_url):
    png_id = upload_fixture(diane_client, "dexa_report.png")
    pdf_id = upload_fixture(diane_client, "dexa_report_scan.pdf")
    process_pending_jobs(database_url, store=store, model_client=NoCredentialClient())
    keys = ("metric_id", "value", "unit", "measurement_date", "aggregation", "flags", "simulated")
    as_png = [{k: c[k] for k in keys} for c in candidates_of(diane_client, png_id)]
    as_pdf = [{k: c[k] for k in keys} for c in candidates_of(diane_client, pdf_id)]
    assert len(as_pdf) == 3 and as_pdf == as_png
    assert doc_of(diane_client, pdf_id)["simulated"] is True


def test_scanned_lab_jpeg_returns_the_twelve_panel_1_fixture_candidates(diane_client, store, database_url):
    doc_id = upload_fixture(diane_client, "lab_panel_1_scan.jpg")
    process_pending_jobs(database_url, store=store, model_client=NoCredentialClient())
    got = candidates_of(diane_client, doc_id)
    assert len(got) == 12 and {c["extraction_method"] for c in got} == {"fixture"}
    ferritin = next(c for c in got if c["metric_id"] == "ferritin")
    assert (ferritin["value"], ferritin["unit"], ferritin["measurement_date"]) == (42, "ng/mL", "2026-09-15")
    assert ferritin["aggregation"] == "single_value"


# -- vision adapter (credential) --------------------------------------------------------


def test_with_credential_scripted_response_gives_vision_candidates_with_model_id(diane_client, store, database_url):
    doc_id = upload_fixture(diane_client)
    fake = ScriptedModelClient([dexa_response()])
    process_pending_jobs(database_url, store=store, model_client=fake)
    doc = doc_of(diane_client, doc_id)
    assert doc["state"] == "ready_for_review" and doc["simulated"] is False
    got = candidates_of(diane_client, doc_id)
    assert [(c["metric_id"], c["value"], c["unit"]) for c in got] == [
        ("body_fat_percent", 34.2, "%"), ("lean_mass", 98.6, "lb"), ("bmd_t_score", -1.1, "T-score"),
    ]
    for c in got:
        assert c["extraction_method"] == "vision_llm" and c["model_id"] == MODEL
        assert c["simulated"] is False and c["aggregation"] == "scan_result"
        assert c["measurement_date"] == "2026-10-02" and c["flags"] == []
    assert len(fake.requests) == 1


def test_missing_unit_is_flagged_and_not_filled_in(diane_client, store, database_url):
    doc_id = upload_fixture(diane_client)
    resp = dexa_response()
    resp["readings"][1]["unit_text"] = None
    process_pending_jobs(database_url, store=store, model_client=ScriptedModelClient([resp]))
    lean = next(c for c in candidates_of(diane_client, doc_id) if c["metric_id"] == "lean_mass")
    assert lean["unit"] is None and lean["flags"] == ["missing_unit"] and lean["value"] == 98.6


@pytest.mark.parametrize("printed", ["Oct 2", "10/02/2026", "2 Oct 2026"])
def test_date_in_another_format_is_kept_as_raw_text_and_flagged(diane_client, store, database_url, printed):
    doc_id = upload_fixture(diane_client)
    resp = dexa_response()
    resp["readings"][0]["raw_date_text"] = printed
    process_pending_jobs(database_url, store=store, model_client=ScriptedModelClient([resp]))
    body_fat = next(c for c in candidates_of(diane_client, doc_id) if c["metric_id"] == "body_fat_percent")
    assert body_fat["measurement_date"] is None
    assert body_fat["raw_date_text"] == printed and body_fat["flags"] == ["ambiguous_date"]


def test_missing_date_is_flagged_not_filled_in(diane_client, store, database_url):
    doc_id = upload_fixture(diane_client)
    resp = dexa_response()
    resp["readings"][0]["raw_date_text"] = None
    process_pending_jobs(database_url, store=store, model_client=ScriptedModelClient([resp]))
    c = candidates_of(diane_client, doc_id)[0]
    assert c["measurement_date"] is None and c["flags"] == ["missing_date"]


def test_empty_source_text_is_kept_and_flagged_no_source_text(diane_client, store, database_url):
    doc_id = upload_fixture(diane_client)
    resp = dexa_response()
    resp["readings"][0]["source_text"] = ""
    process_pending_jobs(database_url, store=store, model_client=ScriptedModelClient([resp]))
    got = candidates_of(diane_client, doc_id)
    assert len(got) == 3 and got[0]["flags"] == ["no_source_text"] and got[1]["flags"] == []


def test_chart_derived_reading_is_dropped_and_the_document_notes_it(diane_client, store, database_url):
    doc_id = upload_fixture(diane_client)
    resp = dexa_response()
    resp["readings"].append(reading("Body fat", "31.0", "%", source="curve point", chart=True))
    resp["readings"].append(reading("Body fat", "30.5", "%", source="curve point", chart=True))
    process_pending_jobs(database_url, store=store, model_client=ScriptedModelClient([resp]))
    got = candidates_of(diane_client, doc_id)
    assert len(got) == 3 and all(c["source_text"] != "curve point" for c in got)
    assert doc_of(diane_client, doc_id)["notes"] == ["chart region not extracted"]


def test_unknown_label_from_the_model_is_rejected_with_a_note(diane_client, store, database_url):
    doc_id = upload_fixture(diane_client)
    resp = dexa_response()
    resp["readings"].append(reading("Visceral fat", "1.2", "lb"))
    process_pending_jobs(database_url, store=store, model_client=ScriptedModelClient([resp]))
    assert len(candidates_of(diane_client, doc_id)) == 3
    assert any("Visceral fat" in n for n in doc_of(diane_client, doc_id)["notes"])


MALFORMED = [
    {"readings": "none"},
    {"readings": [{"label": "Body fat"}]},
    {"readings": [], "extra": 1},
    {"readings": [{**reading("Body fat", "34.2", "%"), "extra": 1}]},
    {"readings": [{**reading("Body fat", "34.2", "%"), "page": "1"}]},
    {"readings": [{**reading("Body fat", "34.2", "%"), "from_chart": "no"}]},
    {"readings": [reading("Body fat", "34.2", "%", page=2)]},  # a page that was not sent
    ["not", "an", "object"],
]


@pytest.mark.parametrize("bad", MALFORMED)
def test_schema_invalid_response_is_transient_and_keeps_no_candidates(diane_client, store, database_url, bad):
    doc_id = upload_fixture(diane_client)
    process_pending_jobs(database_url, store=store, model_client=ScriptedModelClient([bad]), now=soon())
    doc = doc_of(diane_client, doc_id)
    assert (doc["state"], doc["attempts"], doc["failure_reason"]) == ("uploaded", 1, None)
    assert candidates_of(diane_client, doc_id) == []


def test_three_malformed_responses_fail_the_document_with_no_partial_candidates(diane_client, store, database_url):
    r = upload(diane_client, data=two_page_image_pdf(), name="two.pdf", ctype="application/pdf")
    doc_id = r.json()["id"]
    good_page_1 = dexa_response()
    script = [good_page_1, {"readings": "garbage"}] * 3  # page 1 is fine, page 2 is not, every attempt
    fake = ScriptedModelClient(script)
    t0 = soon()
    for minutes in (0, 1, 2):
        process_pending_jobs(database_url, store=store, model_client=fake, now=t0 + timedelta(minutes=minutes))
    doc = doc_of(diane_client, doc_id)
    assert (doc["state"], doc["failure_reason"], doc["attempts"]) == ("failed", "extractor_error", 3)
    assert candidates_of(diane_client, doc_id) == []
    assert len(fake.requests) == 6


def test_refusal_is_transient_then_a_retry_can_succeed(diane_client, store, database_url):
    doc_id = upload_fixture(diane_client)
    fake = ScriptedModelClient([ModelBadResponse("refusal"), dexa_response()])
    t0 = soon()
    process_pending_jobs(database_url, store=store, model_client=fake, now=t0)
    doc = doc_of(diane_client, doc_id)
    assert (doc["state"], doc["attempts"]) == ("uploaded", 1)
    process_pending_jobs(database_url, store=store, model_client=fake, now=t0 + timedelta(minutes=1))
    assert doc_of(diane_client, doc_id)["state"] == "ready_for_review"
    assert len(candidates_of(diane_client, doc_id)) == 3


def test_request_has_the_page_image_and_schema_and_no_member_identity(diane_client, store, database_url):
    r = upload(
        diane_client, data=(FIXTURES / "dexa_report.png").read_bytes(), name="diane-private-scan.png",
        ctype="image/png",
    )
    doc_id = r.json()["id"]
    fake = ScriptedModelClient([dexa_response()])
    process_pending_jobs(database_url, store=store, model_client=fake)
    (request,) = fake.requests
    assert request["max_tokens"] >= 16000
    schema = request["schema"]
    assert schema["type"] == "object" and schema["additionalProperties"] is False
    assert schema["required"] == ["readings"] and list(schema["properties"]) == ["readings"]
    item = schema["properties"]["readings"]["items"]
    assert item["additionalProperties"] is False
    fields = ["label", "raw_value_text", "unit_text", "raw_date_text", "page", "source_text", "from_chart"]
    assert sorted(item["required"]) == sorted(fields) and sorted(item["properties"]) == sorted(fields)
    assert item["properties"]["unit_text"]["type"] == ["string", "null"]
    assert item["properties"]["raw_date_text"]["type"] == ["string", "null"]
    assert item["properties"]["from_chart"]["type"] == "boolean"
    assert item["properties"]["page"]["type"] == "integer"
    (message,) = request["messages"]
    image, text = message["content"][0], message["content"][1]
    assert image["type"] == "image" and image["source"]["type"] == "base64"
    assert image["source"]["media_type"] == "image/png"
    sent = Image.open(io.BytesIO(base64.b64decode(image["source"]["data"])))
    original = Image.open(FIXTURES / "dexa_report.png").convert("RGB")
    assert sent.size == original.size and sent.tobytes() == original.tobytes()
    assert text["type"] == "text"
    everything = json.dumps(request, default=str)
    with psycopg.connect(database_url) as conn:
        display_name = conn.execute("select display_name from members where id = %s", (DIANE_ID,)).fetchone()[0]
    for private in (str(DIANE_ID), display_name, "diane-private-scan", doc_id, "diane"):
        assert private.lower() not in everything.lower(), private


def test_pdf_pages_are_rendered_to_png_images_for_the_model(diane_client, store, database_url):
    upload(diane_client, data=two_page_image_pdf(), name="two.pdf", ctype="application/pdf")
    fake = ScriptedModelClient([{"readings": []}, {"readings": []}])
    process_pending_jobs(database_url, store=store, model_client=fake)
    assert len(fake.requests) == 2
    for request in fake.requests:
        block = request["messages"][0]["content"][0]
        assert block["source"]["media_type"] == "image/png"
        image = Image.open(io.BytesIO(base64.b64decode(block["source"]["data"])))
        assert max(image.size) == pytest.approx(2500, abs=2)


def test_large_image_is_downscaled_below_the_model_limit(diane_client, store, database_url):
    buf = io.BytesIO()
    Image.new("RGB", (3000, 1000), (255, 255, 255)).save(buf, "PNG")
    upload(diane_client, data=buf.getvalue(), name="wide.png", ctype="image/png")
    fake = ScriptedModelClient([{"readings": []}])
    process_pending_jobs(database_url, store=store, model_client=fake)
    block = fake.requests[0]["messages"][0]["content"][0]
    image = Image.open(io.BytesIO(base64.b64decode(block["source"]["data"])))
    assert max(image.size) <= 2576


def _png_with_text() -> bytes:
    info = PngInfo()
    info.add_text("Author", "Diane Example")
    info.add_text("Title", "diane-private-scan")
    buf = io.BytesIO()
    Image.new("RGB", (80, 60), (250, 250, 250)).save(buf, "PNG", pnginfo=info)
    return buf.getvalue()


def _jpeg_with_exif() -> bytes:
    exif = Image.Exif()
    exif[0x013B] = "Diane Example"  # Artist
    exif[0x010E] = "diane-private-scan"  # ImageDescription
    buf = io.BytesIO()
    Image.new("RGB", (80, 60), (250, 250, 250)).save(buf, "JPEG", exif=exif)
    return buf.getvalue()


@pytest.mark.parametrize("make,ctype", [(_png_with_text, "image/png"), (_jpeg_with_exif, "image/jpeg")])
def test_image_metadata_is_not_sent_to_the_model(diane_client, store, database_url, make, ctype):
    data = make()
    assert b"Diane" in data  # the upload really carries the metadata
    upload(diane_client, data=data, name="diane-private-scan.png", ctype=ctype)
    fake = ScriptedModelClient([{"readings": []}])
    process_pending_jobs(database_url, store=store, model_client=fake)
    block = fake.requests[0]["messages"][0]["content"][0]
    assert block["source"]["media_type"] == "image/png"
    sent = base64.b64decode(block["source"]["data"])
    assert b"Diane" not in sent and b"diane-private-scan" not in sent
    assert Image.open(io.BytesIO(sent)).size == (80, 60)


# -- time and page bounds ----------------------------------------------------------------


def _extractor_with(fake, clock=None):
    kw = {} if clock is None else {"clock": clock}
    return RoutingExtractor(visual=VisionExtractor(fake, MODEL, **kw))


def test_time_budget_exhausted_after_page_one_is_transient_with_one_request(diane_client, store, database_url):
    doc_id = upload(diane_client, data=two_page_image_pdf(), name="two.pdf", ctype="application/pdf").json()["id"]
    fake = ScriptedModelClient([dexa_response()])
    ticks = iter([0.0, 0.0, 241.0])  # start, before page 1, before page 2
    process_pending_jobs(
        database_url, store=store, extractors=_extractor_with(fake, lambda: next(ticks)), now=soon()
    )
    doc = doc_of(diane_client, doc_id)
    assert (doc["state"], doc["attempts"], doc["failure_reason"]) == ("uploaded", 1, None)
    assert len(fake.requests) == 1
    assert candidates_of(diane_client, doc_id) == []


def test_pdf_over_ten_pages_fails_unsupported_format_without_calling_the_model(diane_client, store, database_url):
    pages = [Image.new("RGB", (100, 130), (255, 255, 255)) for _ in range(11)]
    buf = io.BytesIO()
    pages[0].save(buf, "PDF", save_all=True, append_images=pages[1:])
    doc_id = upload(diane_client, data=buf.getvalue(), name="long.pdf", ctype="application/pdf").json()["id"]
    fake = ScriptedModelClient([])
    process_pending_jobs(database_url, store=store, model_client=fake)
    doc = doc_of(diane_client, doc_id)
    assert (doc["state"], doc["failure_reason"]) == ("failed", "unsupported_format")
    assert fake.requests == [] and candidates_of(diane_client, doc_id) == []


# -- worker start-up ---------------------------------------------------------------------


def test_worker_refuses_to_start_in_production_without_a_credential(monkeypatch):
    from plait import worker

    monkeypatch.setenv("PLAIT_ENV", "production")
    monkeypatch.setenv("PLAIT_LLM_AUTH_TOKEN", "")
    monkeypatch.setattr("sys.argv", ["worker", "--once"])
    with pytest.raises(SystemExit) as exc:
        worker.main()
    assert "PLAIT_LLM_AUTH_TOKEN" in str(exc.value)


# -- routing -----------------------------------------------------------------------------


class SpyVisual:
    def __init__(self):
        self.calls = []

    def extract(self, data, media_type):
        self.calls.append(media_type)
        return ExtractionResult([])


@pytest.mark.parametrize(
    "name,visual", [("lab_panel_1_scan.jpg", True), ("dexa_report.png", True), ("dexa_report_scan.pdf", True),
                    ("lab_panel_1.pdf", False)],
)
def test_router_sends_images_and_text_less_pdfs_to_the_visual_path(name, visual):
    spy = SpyVisual()
    result = RoutingExtractor(visual=spy).extract((FIXTURES / name).read_bytes(), CTYPES[Path(name).suffix])
    assert bool(spy.calls) is visual
    if not visual:
        assert {c.extraction_method for c in result.candidates} == {"pdf_text"} and len(result.candidates) == 12


# -- gateway client: bad responses -------------------------------------------------------


def _gateway(stop_reason="end_turn", text="{}"):
    def handler(request):
        return httpx2.Response(200, json={
            "id": "m", "type": "message", "role": "assistant", "model": MODEL,
            "content": [{"type": "text", "text": text}] if text is not None else [],
            "stop_reason": stop_reason, "stop_sequence": None,
            "usage": {"input_tokens": 1, "output_tokens": 1},
        })

    settings = Settings(
        env="development", database_url="", llm_base_url="https://gateway.example.test",
        llm_auth_token="t", model=MODEL, dev_token_secret="", auth_verifier="dev",
        supabase_jwt_secret="", storage_dir="",
    )
    return GatewayModelClient(settings, http_client=httpx2.Client(transport=httpx2.MockTransport(handler)))


CALL = dict(system="s", messages=[{"role": "user", "content": "x"}], schema={"type": "object"}, max_tokens=100)


@pytest.mark.parametrize("stop_reason,text", [("refusal", "{}"), ("max_tokens", '{"readings": ['),
                                              ("end_turn", "not json"), ("end_turn", None)])
def test_gateway_refusal_truncation_and_non_json_raise_model_bad_response(stop_reason, text):
    with pytest.raises(ModelBadResponse):
        _gateway(stop_reason, text).structured(**CALL)


def test_gateway_client_has_a_timeout_well_below_the_worker_lease():
    timeout = _gateway()._client.timeout
    assert 0 < timeout <= 120


def test_scripted_client_raises_a_queued_exception():
    fake = ScriptedModelClient([ValueError("boom")])
    with pytest.raises(ValueError):
        fake.structured(**CALL)


# -- generator ---------------------------------------------------------------------------


def test_regenerating_new_fixtures_is_byte_identical_to_committed(tmp_path):
    generate_all(tmp_path)
    for name in NEW_FIXTURES:
        stem = name.rsplit(".", 1)[0]
        for fname in (name, f"{stem}.truth.json"):
            fresh = hashlib.sha256((tmp_path / fname).read_bytes()).hexdigest()
            assert fresh == hashlib.sha256((FIXTURES / fname).read_bytes()).hexdigest(), fname


def test_truth_files_list_the_expected_candidates():
    dexa = json.loads((FIXTURES / "dexa_report.truth.json").read_text())["candidates"]
    assert [(c["metric_id"], c["value"], c["unit"], c["measurement_date"], c["aggregation"]) for c in dexa] == [
        ("body_fat_percent", "34.2", "%", "2026-10-02", "scan_result"),
        ("lean_mass", "98.6", "lb", "2026-10-02", "scan_result"),
        ("bmd_t_score", "-1.1", "T-score", "2026-10-02", "scan_result"),
    ]
    assert {c["extraction_method"] for c in dexa} == {"fixture"}
    lab = json.loads((FIXTURES / "lab_panel_1_scan.truth.json").read_text())["candidates"]
    assert len(lab) == 12 and {c["aggregation"] for c in lab} == {"single_value"}


def _first_page_image(name):
    data = (FIXTURES / name).read_bytes()
    if name.endswith(".pdf"):
        import pypdfium2 as pdfium

        pdf = pdfium.PdfDocument(data)
        return pdf[0].render(scale=1).to_pil().convert("L"), pdf
    return Image.open(io.BytesIO(data)).convert("L"), None


@pytest.mark.parametrize("name", NEW_FIXTURES)
def test_every_new_fixture_page_carries_the_synthetic_stamp(name):
    img, _pdf = _first_page_image(name)
    w, h = img.size
    x0, y0, x1, y1 = STAMP_BAND  # fractions of the page
    band = img.crop((int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h)))
    assert band.getextrema()[0] < 100, "no dark pixels where the stamp is drawn"
    assert STAMP.startswith("SYNTHETIC")


def test_scan_rotation_is_within_two_degrees():
    assert 0 < abs(JPEG_ROTATION_DEGREES) <= 2


def test_image_only_pdf_has_no_text_layer():
    from plait.extraction.pdf_text import read_pages

    pages = read_pages((FIXTURES / "dexa_report_scan.pdf").read_bytes())
    assert pages and all(not any(lines) for lines in pages)
