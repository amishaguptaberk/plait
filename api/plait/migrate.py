"""Apply api/migrations/*.sql in name order. Safe to run repeatedly."""

from pathlib import Path

import psycopg

from plait.settings import Settings, load_env_file

_LOCK_ID = 7_041_001  # arbitrary app-wide advisory lock id
MIGRATIONS_DIR = Path(__file__).resolve().parents[1] / "migrations"


def migrate(database_url: str, migrations_dir: Path = MIGRATIONS_DIR) -> list[str]:
    """Apply pending migrations, each in its own transaction. Returns the names applied."""
    applied_now: list[str] = []
    with psycopg.connect(database_url) as conn:
        # Serialize concurrent runs; released when the session ends.
        conn.execute("select pg_advisory_lock(%s)", (_LOCK_ID,))
        conn.execute(
            "create table if not exists schema_migrations ("
            "name text primary key, applied_at timestamptz not null default now())"
        )
        conn.commit()
        done = {r[0] for r in conn.execute("select name from schema_migrations")}
        conn.commit()  # so each migration below is a real transaction, not a savepoint
        for path in sorted(migrations_dir.glob("*.sql")):
            if path.name in done:
                continue
            with conn.transaction():
                conn.execute(path.read_text())
                conn.execute("insert into schema_migrations (name) values (%s)", (path.name,))
            applied_now.append(path.name)
    return applied_now


if __name__ == "__main__":
    load_env_file()
    for name in migrate(Settings.from_env().database_url):
        print(f"applied {name}")
