"""Model-client interface, live gateway adapter, no-credential stand-in and scripted fake.

The live adapter reads only PLAIT_* settings. It never lets the SDK fall back to ambient
ANTHROPIC_* variables, so a developer's own tool configuration cannot redirect app traffic.
"""

import contextlib
import json
import os
import threading
import time
from typing import Any, Callable, Protocol

import anthropic
import httpx2

from plait.settings import Settings

TRANSIENT_STATUSES = {429, 424, 503, 504}
MAX_ATTEMPTS = 3
BACKOFF_BASE_SECONDS = 0.5
# Per-request HTTP timeout, well below the worker lease (10 minutes).
REQUEST_TIMEOUT_SECONDS = 90.0


class ModelUnavailable(Exception):
    """No credential is configured; callers should use their labeled fallback."""


class ModelAuthError(Exception):
    """Gateway rejected the key (401). Not retryable."""


class ModelCreditsError(Exception):
    """Gateway reports insufficient credits (402). Not retryable."""


class ModelTransientError(Exception):
    """Transient gateway failure persisted through all retries."""


class ModelBadResponse(Exception):
    """The model refused, ran out of tokens, or returned text that is not JSON. Callers treat
    it as transient."""


class ScriptedQueueEmpty(Exception):
    pass


class ModelClient(Protocol):
    has_credential: bool

    def structured(self, *, system: str, messages: list[dict], schema: dict, max_tokens: int) -> dict: ...

    def tool_turn(self, *, system: str, messages: list[dict], tools: list[dict], max_tokens: int) -> Any:
        """One turn with tools; returns a response with `.content` blocks and `.stop_reason`."""


class NoCredentialClient:
    has_credential = False

    def structured(self, **_: Any) -> dict:
        raise ModelUnavailable("no credential configured")

    def tool_turn(self, **_: Any) -> Any:
        raise ModelUnavailable("no credential configured")


_ENV_LOCK = threading.Lock()


@contextlib.contextmanager
def _without_ambient_anthropic_env():
    with _ENV_LOCK:
        saved: dict[str, str] = {}
        try:
            for k in [k for k in os.environ if k.startswith("ANTHROPIC_")]:
                value = os.environ.pop(k, None)
                if value is not None:
                    saved[k] = value
            yield
        finally:
            os.environ.update(saved)


class GatewayModelClient:
    has_credential = True

    def __init__(
        self,
        settings: Settings,
        http_client: httpx2.Client | None = None,
        sleep: Callable[[float], None] = time.sleep,
    ):
        self._model = settings.model
        self._sleep = sleep
        # Explicit base_url and auth_token make the SDK skip ANTHROPIC_API_KEY / _AUTH_TOKEN /
        # _BASE_URL. Other ANTHROPIC_* variables (e.g. custom headers) are still read at
        # construction, so build the client with them removed from the environment.
        with _without_ambient_anthropic_env():
            self._client = anthropic.Anthropic(
                base_url=settings.llm_base_url,
                auth_token=settings.llm_auth_token,
                max_retries=0,
                timeout=REQUEST_TIMEOUT_SECONDS,
                http_client=http_client,
            )

    def _create(self, **kwargs: Any) -> Any:
        for attempt in range(MAX_ATTEMPTS):
            try:
                return self._client.messages.create(
                    model=self._model, thinking={"type": "adaptive"}, **kwargs
                )
            except anthropic.APIStatusError as exc:
                if exc.status_code == 401:
                    raise ModelAuthError("invalid gateway key") from exc
                if exc.status_code == 402:
                    raise ModelCreditsError("insufficient gateway credits") from exc
                if exc.status_code not in TRANSIENT_STATUSES:
                    raise
                error: Exception = exc
            except anthropic.APIConnectionError as exc:
                error = exc
            if attempt < MAX_ATTEMPTS - 1:
                self._sleep(BACKOFF_BASE_SECONDS * 2**attempt)
        raise ModelTransientError("gateway unavailable after retries") from error

    def structured(self, *, system: str, messages: list[dict], schema: dict, max_tokens: int) -> dict:
        response = self._create(
            system=system,
            messages=messages,
            max_tokens=max_tokens,
            extra_body={"output_config": {"format": {"type": "json_schema", "schema": schema}}},
        )
        if response.stop_reason in ("refusal", "max_tokens"):
            raise ModelBadResponse(f"model stopped with {response.stop_reason}")
        text = next((b.text for b in response.content if b.type == "text"), None)
        if text is None:
            raise ModelBadResponse("model returned no text")
        try:
            return json.loads(text)
        except ValueError as exc:
            raise ModelBadResponse("model returned text that is not JSON") from exc

    def tool_turn(self, *, system: str, messages: list[dict], tools: list[dict], max_tokens: int) -> Any:
        # No forced tool_choice: it is rejected together with adaptive thinking.
        return self._create(system=system, messages=messages, tools=tools, max_tokens=max_tokens)


class ScriptedModelClient:
    """Test fake: returns queued responses in order and records every request."""

    has_credential = True

    def __init__(self, responses: list[Any] | None = None):
        self._queue = list(responses or [])
        self.requests: list[dict] = []

    def _next(self, kind: str, request: dict) -> Any:
        self.requests.append({"kind": kind, **request})
        if not self._queue:
            raise ScriptedQueueEmpty(
                f"ScriptedModelClient has no queued response for request #{len(self.requests)} ({kind})"
            )
        item = self._queue.pop(0)
        if isinstance(item, Exception):
            raise item
        return item

    def structured(self, *, system: str, messages: list[dict], schema: dict, max_tokens: int) -> dict:
        return self._next(
            "structured",
            {"system": system, "messages": messages, "schema": schema, "max_tokens": max_tokens},
        )

    def tool_turn(self, *, system: str, messages: list[dict], tools: list[dict], max_tokens: int) -> Any:
        return self._next(
            "tool_turn",
            {"system": system, "messages": messages, "tools": tools, "max_tokens": max_tokens},
        )


def get_model_client(
    settings: Settings,
    http_client: httpx2.Client | None = None,
    sleep: Callable[[float], None] = time.sleep,
) -> ModelClient:
    if not settings.llm_auth_token:
        return NoCredentialClient()
    return GatewayModelClient(settings, http_client=http_client, sleep=sleep)
