import re
from pathlib import Path

import pytest

from plait.app import app
from plait.settings import REPO_ROOT, Settings
from plait.storage import LocalFileStore


def test_round_trip_returns_identical_bytes(tmp_path):
    store = LocalFileStore(tmp_path / "s")
    data = bytes(range(256)) * 10
    key = store.put(data, "application/pdf")
    assert store.get(key) == data
    assert "." not in key and "/" not in key
    assert store.put(data, "application/pdf") != key
    store.delete(key)
    with pytest.raises(FileNotFoundError):
        store.get(key)
    store.delete(key)  # deleting twice is harmless


@pytest.mark.parametrize("key", ["../etc/passwd", "a/b", "", "report.pdf", "/abs", "A" * 32])
def test_non_opaque_keys_are_refused(tmp_path, key):
    store = LocalFileStore(tmp_path / "s")
    for op in (store.get, store.delete):
        with pytest.raises(ValueError):
            op(key)


def test_default_storage_dir_is_outside_served_and_source_dirs(monkeypatch):
    monkeypatch.delenv("PLAIT_STORAGE_DIR")
    root = Settings.from_env().storage_dir.resolve()
    assert root == (REPO_ROOT / "storage").resolve()
    for served in (REPO_ROOT / "web", REPO_ROOT / "api"):
        assert not root.is_relative_to(served.resolve())


def test_no_route_accepts_a_storage_key(anon_client):
    bad = {"key", "storage_key", "path", "file_path", "filename"}
    paths = app.openapi()["paths"]
    assert "/api/me" in paths
    for path in paths:
        names = set(re.findall(r"{(\w+)(?::\w+)?}", path))
        assert not names & bad, path
        assert not path.startswith("/storage")
    store_key = LocalFileStore(Path(Settings.from_env().storage_dir)).put(b"x", "text/plain")
    assert anon_client.get(f"/api/files/{store_key}").status_code == 404
    assert anon_client.get(f"/storage/{store_key}").status_code == 404
