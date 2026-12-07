import os
import socket
import uuid
from pathlib import Path
from urllib.parse import urlparse

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg.conninfo import make_conninfo

# Tests must not pick up a developer's .env.local (it may hold a real gateway key).
import plait.settings

plait.settings.load_env_file = lambda *a, **k: None

from plait.app import app, get_model  # noqa: E402
from plait.auth import issue_dev_token  # noqa: E402
from plait.migrate import migrate  # noqa: E402
from plait.model_client import ScriptedModelClient  # noqa: E402
from plait.seed import AMISHA_ID, DIANE_ID, JORDAN_ID, seed  # noqa: E402

TEST_SECRET = "test-only-dev-token-secret-0123456789-" + "x" * 29  # 64 bytes (HS512-safe)
GATEWAY_HOST = "api.concentrate.ai"
ADMIN_URL = os.environ.get("PLAIT_TEST_ADMIN_DATABASE_URL", "postgresql://localhost:5432/postgres")


def _create_db() -> tuple[str, str]:
    name = f"plait_test_{uuid.uuid4().hex[:10]}"
    with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
        admin.execute(f'create database "{name}"')
    return name, make_conninfo(ADMIN_URL, dbname=name)


def _drop_db(name: str) -> None:
    with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
        admin.execute(f'drop database if exists "{name}" with (force)')


@pytest.fixture(scope="session")
def database_url():
    name, url = _create_db()
    migrate(url)
    seed(url)
    yield url
    _drop_db(name)


@pytest.fixture
def scratch_database_url():
    """An empty database for tests that exercise migrate/seed themselves."""
    name, url = _create_db()
    yield url
    _drop_db(name)


@pytest.fixture(autouse=True)
def test_env(monkeypatch, database_url, tmp_path):
    monkeypatch.setenv("DATABASE_URL", database_url)
    monkeypatch.setenv("PLAIT_ENV", "development")
    monkeypatch.setenv("PLAIT_DEV_TOKEN_SECRET", TEST_SECRET)
    monkeypatch.setenv("PLAIT_AUTH_VERIFIER", "dev")
    monkeypatch.setenv("PLAIT_LLM_AUTH_TOKEN", "")
    monkeypatch.setenv("PLAIT_LLM_BASE_URL", f"https://{GATEWAY_HOST}")
    monkeypatch.setenv("PLAIT_STORAGE_DIR", str(tmp_path / "storage"))


@pytest.fixture(autouse=True)
def fake_model():
    fake = ScriptedModelClient()
    app.dependency_overrides[get_model] = lambda: fake
    yield fake
    app.dependency_overrides.pop(get_model, None)


@pytest.fixture(autouse=True)
def block_gateway(monkeypatch):
    """Fail the test if anything resolves or connects to the gateway host."""
    hosts = {GATEWAY_HOST, urlparse(os.environ.get("PLAIT_LLM_BASE_URL", "")).hostname}
    attempts: list[str] = []
    real_getaddrinfo, real_create_connection = socket.getaddrinfo, socket.create_connection

    def getaddrinfo(host, *a, **k):
        if host in hosts:
            attempts.append(host)
            raise AssertionError(f"test attempted to reach the model gateway: {host}")
        return real_getaddrinfo(host, *a, **k)

    def create_connection(address, *a, **k):
        if address[0] in hosts:
            attempts.append(address[0])
            raise AssertionError(f"test attempted to reach the model gateway: {address[0]}")
        return real_create_connection(address, *a, **k)

    monkeypatch.setattr(socket, "getaddrinfo", getaddrinfo)
    monkeypatch.setattr(socket, "create_connection", create_connection)
    yield attempts
    assert not attempts, f"outbound gateway requests attempted: {attempts}"


def _client(member_id=None) -> TestClient:
    client = TestClient(app)
    if member_id is not None:
        token = issue_dev_token(member_id, TEST_SECRET)
        client.headers["Authorization"] = f"Bearer {token}"
    return client


@pytest.fixture
def anon_client():
    return _client()


@pytest.fixture
def diane_client():
    return _client(DIANE_ID)


@pytest.fixture
def amisha_client():
    return _client(AMISHA_ID)


@pytest.fixture
def jordan_client():
    return _client(JORDAN_ID)


@pytest.fixture
def make_member(database_url):
    """Create a test-only member; returns (id, client). Removed after the test."""
    created: list[uuid.UUID] = []

    def make(role: str, display_name: str = "Test Member"):
        member_id = uuid.uuid4()
        with psycopg.connect(database_url) as conn:
            conn.execute(
                "insert into members (id, display_name, role) values (%s, %s, %s)",
                (member_id, display_name, role),
            )
        created.append(member_id)
        return member_id, _client(member_id)

    yield make
    with psycopg.connect(database_url) as conn:
        for member_id in created:
            conn.execute("delete from members where id = %s", (member_id,))


@pytest.fixture
def clean_documents(database_url):
    """Documents persist in the shared session database; start each test without any."""
    with psycopg.connect(database_url) as conn:
        conn.execute("delete from documents")
    yield
    with psycopg.connect(database_url) as conn:
        conn.execute("delete from documents")


@pytest.fixture
def store(tmp_path):
    """The same private store the API uses (PLAIT_STORAGE_DIR is tmp_path/storage)."""
    from plait.storage import LocalFileStore

    return LocalFileStore(tmp_path / "storage")


@pytest.fixture(autouse=True)
def no_storage_keys_in_responses(monkeypatch, database_url):
    """Fail any test whose HTTP response (headers or body, streamed or not) exposes a file key."""
    real_send = TestClient.send  # the client's own base class, so stream() is covered too

    def stored_keys() -> list[str]:
        with psycopg.connect(database_url) as conn:
            return [r[0] for r in conn.execute("select storage_key from documents").fetchall()]

    def send(self, request, *args, **kwargs):
        response = real_send(self, request, *args, **kwargs)
        response.read()  # makes streamed bodies scannable; they stay readable afterwards
        haystack = response.content + repr(list(response.headers.items())).encode()
        for key in stored_keys():
            assert key.encode() not in haystack, "a response exposed a storage key"
        return response

    monkeypatch.setattr(TestClient, "send", send)


@pytest.fixture
def diane_as_seeded(database_url):
    """Diane is shared across tests: put her back to her seeded intake and add-ons, nothing else."""
    from plait.seed import DIANE_ID

    def reset():
        with psycopg.connect(database_url) as conn:
            conn.execute("delete from plan_items where member_id = %s", (DIANE_ID,))
            conn.execute("delete from preferences where member_id = %s and source = 'heard'", (DIANE_ID,))
            conn.execute("delete from ai_suggestions where member_id = %s and kind in ('heard_extraction', 'plan_agent')", (DIANE_ID,))
            conn.execute("delete from strand_choices where member_id = %s", (DIANE_ID,))
            conn.execute("delete from assessment_responses where member_id = %s and seed_source is null", (DIANE_ID,))
            conn.execute("delete from member_add_ons where member_id = %s", (DIANE_ID,))
            conn.execute("insert into member_add_ons (member_id, add_on) values (%s, 'mend')", (DIANE_ID,))
    reset()
    yield
    reset()
