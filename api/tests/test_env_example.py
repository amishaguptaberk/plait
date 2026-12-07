import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VAR_RE = re.compile(r"""["'](PLAIT_[A-Z_]+|DATABASE_URL|SUPABASE_[A-Z_]+)["']""")


def _example() -> dict[str, str]:
    out = {}
    for line in (ROOT / ".env.example").read_text().splitlines():
        if line.strip() and not line.startswith("#") and "=" in line:
            k, _, v = line.partition("=")
            out[k.strip()] = v.strip()
    return out


def _vars_read_by_code() -> set[str]:
    found = set()
    for path in (ROOT / "api").rglob("*.py"):
        if ".venv" in path.parts or path.name == "test_env_example.py":
            continue
        found |= set(VAR_RE.findall(path.read_text()))
    return found


def test_every_variable_the_code_reads_is_in_env_example():
    example = _example()
    read = _vars_read_by_code()
    assert {"DATABASE_URL", "PLAIT_LLM_AUTH_TOKEN", "SUPABASE_JWT_SECRET"} <= read
    assert read - set(example) == set()


def test_env_example_has_no_secret_looking_values():
    for key, value in _example().items():
        if not value:
            continue
        has_credentials = re.search(r"://[^/@]*:[^/@]*@", value)
        plain = re.fullmatch(r"[A-Za-z0-9._-]{1,32}", value) or re.match(r"(https?|postgresql)://", value)
        assert plain and not has_credentials, f"{key} looks like it holds a secret"
        assert not re.match(r"(sk-|eyJ)", value), key


def test_local_env_file_is_git_ignored():
    lines = (ROOT / ".gitignore").read_text().splitlines()
    assert ".env.local" in lines
