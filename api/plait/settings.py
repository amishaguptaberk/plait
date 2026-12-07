"""Settings read from the process environment (and repo-root .env.local for local runs)."""

import os
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]


def load_env_file(path: Path | None = None) -> None:
    """Load KEY=VALUE lines from .env.local without overriding real environment variables."""
    path = path or REPO_ROOT / ".env.local"
    if not path.is_file():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        os.environ.setdefault(key.strip(), value.strip().strip("'\""))


@dataclass(frozen=True)
class Settings:
    env: str
    database_url: str
    llm_base_url: str
    llm_auth_token: str
    model: str
    dev_token_secret: str
    auth_verifier: str
    supabase_jwt_secret: str
    storage_dir: Path

    @classmethod
    def from_env(cls) -> "Settings":
        e = os.environ
        return cls(
            env=e.get("PLAIT_ENV", "development"),
            database_url=e.get("DATABASE_URL", "postgresql://localhost:5432/plait_dev"),
            llm_base_url=e.get("PLAIT_LLM_BASE_URL") or "https://api.concentrate.ai",
            llm_auth_token=e.get("PLAIT_LLM_AUTH_TOKEN", ""),
            model=e.get("PLAIT_MODEL") or "claude-opus-5-5",
            dev_token_secret=e.get("PLAIT_DEV_TOKEN_SECRET", ""),
            auth_verifier=e.get("PLAIT_AUTH_VERIFIER") or "dev",
            supabase_jwt_secret=e.get("SUPABASE_JWT_SECRET", ""),
            storage_dir=Path(e.get("PLAIT_STORAGE_DIR") or REPO_ROOT / "storage"),
        )
