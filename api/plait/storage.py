"""Private file store. Keys are opaque and random; callers never supply paths."""

import re
import uuid
from pathlib import Path
from typing import Protocol

_KEY_RE = re.compile(r"[0-9a-f]{32}")


class FileStore(Protocol):
    def put(self, data: bytes, content_type: str) -> str: ...
    def get(self, key: str) -> bytes: ...
    def delete(self, key: str) -> None: ...


class LocalFileStore:
    """Writes under `root`, which must not be a directory the server serves."""

    def __init__(self, root: Path):
        self._root = Path(root)
        self._root.mkdir(parents=True, exist_ok=True)

    def _path(self, key: str) -> Path:
        if not isinstance(key, str) or not _KEY_RE.fullmatch(key):
            raise ValueError("invalid storage key")
        return self._root / key

    def put(self, data: bytes, content_type: str) -> str:
        key = uuid.uuid4().hex
        self._path(key).write_bytes(data)
        self._path(key).with_suffix(".type").write_text(content_type)
        return key

    def get(self, key: str) -> bytes:
        return self._path(key).read_bytes()

    def delete(self, key: str) -> None:
        self._path(key).unlink(missing_ok=True)
        self._path(key).with_suffix(".type").unlink(missing_ok=True)
