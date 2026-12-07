import json

import httpx2
import pytest

from plait.model_client import (
    GatewayModelClient,
    ModelAuthError,
    ModelCreditsError,
    ModelTransientError,
    ModelUnavailable,
    ScriptedModelClient,
    ScriptedQueueEmpty,
    get_model_client,
)
from plait.settings import Settings

TOKEN = "plait-gateway-token"


def _settings(**over):
    base = dict(
        env="development", database_url="", llm_base_url="https://gateway.example.test",
        llm_auth_token=TOKEN, model="claude-opus-5-5", dev_token_secret="", auth_verifier="dev",
        supabase_jwt_secret="", storage_dir="",
    )
    base.update(over)
    return Settings(**base)


def _message(text="{}", content=None):
    return {
        "id": "msg_1", "type": "message", "role": "assistant", "model": "claude-opus-5-5",
        "content": content or [{"type": "text", "text": text}],
        "stop_reason": "end_turn", "stop_sequence": None,
        "usage": {"input_tokens": 1, "output_tokens": 1},
    }


def _client(handler, **kw):
    sleeps = []
    http = httpx2.Client(transport=httpx2.MockTransport(handler))
    return GatewayModelClient(_settings(**kw), http_client=http, sleep=sleeps.append), sleeps


CALL = dict(system="s", messages=[{"role": "user", "content": "hi"}], schema={"type": "object"}, max_tokens=100)


def test_scripted_client_returns_in_order_and_records():
    fake = ScriptedModelClient([{"a": 1}, "second"])
    assert fake.structured(**CALL) == {"a": 1}
    assert fake.tool_turn(system="s", messages=[], tools=[{"name": "t"}], max_tokens=5) == "second"
    assert [r["kind"] for r in fake.requests] == ["structured", "tool_turn"]
    assert fake.requests[1]["tools"] == [{"name": "t"}]
    assert fake.requests[0]["schema"] == {"type": "object"}
    with pytest.raises(ScriptedQueueEmpty, match="no queued response"):
        fake.structured(**CALL)


def test_no_credential_is_detectable_and_calls_raise():
    client = get_model_client(_settings(llm_auth_token=""))
    assert client.has_credential is False
    with pytest.raises(ModelUnavailable, match="no credential configured"):
        client.structured(**CALL)
    with pytest.raises(ModelUnavailable):
        client.tool_turn(system="s", messages=[], tools=[], max_tokens=5)
    assert get_model_client(_settings()).has_credential is True


def test_ambient_anthropic_variables_are_ignored(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "ambient-key-junk")
    monkeypatch.setenv("ANTHROPIC_AUTH_TOKEN", "ambient-token-junk")
    monkeypatch.setenv("ANTHROPIC_BASE_URL", "https://ambient.example.invalid")
    monkeypatch.setenv("ANTHROPIC_CUSTOM_HEADERS", "x-ambient: ambient-header-junk")
    seen = []

    def handler(request):
        seen.append(request)
        return httpx2.Response(200, json=_message('{"ok": true}'))

    client, _ = _client(handler)
    assert client.structured(**CALL) == {"ok": True}
    req = seen[0]
    assert req.url.host == "gateway.example.test"
    assert req.headers["authorization"] == f"Bearer {TOKEN}"
    assert "ambient" not in json.dumps(dict(req.headers))
    assert "ambient" not in str(req.url)
    assert "x-api-key" not in req.headers
    import os
    assert os.environ["ANTHROPIC_API_KEY"] == "ambient-key-junk"  # environment restored


def test_request_shape_for_structured_and_tool_turn():
    bodies = []

    def handler(request):
        bodies.append(json.loads(request.content))
        return httpx2.Response(200, json=_message('{"x": 1}'))

    client, _ = _client(handler)
    client.structured(**CALL)
    client.tool_turn(system="s", messages=CALL["messages"], tools=[{"name": "t", "input_schema": {"type": "object"}}], max_tokens=7)
    s, t = bodies
    assert s["model"] == "claude-opus-5-5" and s["thinking"] == {"type": "adaptive"}
    assert s["output_config"] == {"format": {"type": "json_schema", "schema": {"type": "object"}}}
    assert t["tools"][0]["name"] == "t" and "tool_choice" not in t and "output_config" not in t


def test_tool_turn_returns_blocks_and_stop_reason():
    content = [{"type": "tool_use", "id": "tu_1", "name": "t", "input": {"a": 1}}]
    body = _message(content=content) | {"stop_reason": "tool_use"}
    client, _ = _client(lambda r: httpx2.Response(200, json=body))
    resp = client.tool_turn(system="s", messages=[], tools=[], max_tokens=5)
    assert resp.stop_reason == "tool_use" and resp.content[0].input == {"a": 1}


def _error(status):
    return httpx2.Response(status, json={"type": "error", "error": {"type": "x", "message": "boom"}})


@pytest.mark.parametrize("status,exc,msg", [
    (401, ModelAuthError, "invalid gateway key"),
    (402, ModelCreditsError, "insufficient gateway credits"),
])
def test_non_retryable_errors(status, exc, msg):
    calls = []
    client, sleeps = _client(lambda r: calls.append(1) or _error(status))
    with pytest.raises(exc, match=msg):
        client.structured(**CALL)
    assert len(calls) == 1 and sleeps == []


@pytest.mark.parametrize("status", [429, 424, 503, 504])
def test_transient_errors_retry_with_backoff_then_fail(status):
    calls = []
    client, sleeps = _client(lambda r: calls.append(1) or _error(status))
    with pytest.raises(ModelTransientError):
        client.tool_turn(system="s", messages=[], tools=[], max_tokens=5)
    assert len(calls) == 3
    assert sleeps == [0.5, 1.0]


def test_transient_error_then_success():
    responses = [_error(503), httpx2.Response(200, json=_message('{"ok": 1}'))]
    client, sleeps = _client(lambda r: responses.pop(0))
    assert client.structured(**CALL) == {"ok": 1}
    assert len(sleeps) == 1


def test_default_gateway_settings(monkeypatch):
    for var in ("PLAIT_LLM_BASE_URL", "PLAIT_MODEL"):
        monkeypatch.delenv(var, raising=False)
    s = Settings.from_env()
    assert s.llm_base_url == "https://api.concentrate.ai" and s.model == "claude-opus-5-5"
    assert s.llm_auth_token == ""


def test_harness_blocks_gateway_access(block_gateway):
    client = get_model_client(_settings(llm_base_url="https://api.concentrate.ai"))
    with pytest.raises(Exception):
        client.structured(**CALL)  # real network path; the harness must intercept it
    assert block_gateway, "harness did not see the attempted gateway connection"
    block_gateway.clear()  # the attempt above was deliberate


def test_building_clients_from_threads_is_serialized_and_env_free(monkeypatch):
    import os
    import threading
    import time
    from concurrent.futures import ThreadPoolExecutor

    import plait.model_client as mc

    monkeypatch.setenv("ANTHROPIC_API_KEY", "ambient-key-junk")
    monkeypatch.setenv("ANTHROPIC_CUSTOM_HEADERS", "x-a: b")
    state = {"in_flight": 0, "max_in_flight": 0, "saw_ambient": False}
    guard = threading.Lock()

    def fake_anthropic(**_kwargs):
        with guard:
            state["in_flight"] += 1
            state["max_in_flight"] = max(state["max_in_flight"], state["in_flight"])
            if any(k.startswith("ANTHROPIC_") for k in os.environ):
                state["saw_ambient"] = True
        time.sleep(0.02)
        with guard:
            state["in_flight"] -= 1
        return object()

    monkeypatch.setattr(mc.anthropic, "Anthropic", fake_anthropic)
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(lambda _: mc.GatewayModelClient(_settings()), range(8)))
    assert state["max_in_flight"] == 1
    assert state["saw_ambient"] is False
    assert os.environ["ANTHROPIC_API_KEY"] == "ambient-key-junk"
    assert os.environ["ANTHROPIC_CUSTOM_HEADERS"] == "x-a: b"


def test_dependency_reuses_one_live_client_across_requests(monkeypatch):
    from plait.app import app, get_model

    monkeypatch.setenv("PLAIT_LLM_AUTH_TOKEN", "some-token")
    app.dependency_overrides.pop(get_model, None)  # the harness fake is restored by its fixture
    from plait.settings import Settings

    first = get_model(Settings.from_env())
    second = get_model(Settings.from_env())
    assert first is second and first.has_credential
