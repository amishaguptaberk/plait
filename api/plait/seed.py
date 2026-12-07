"""Seed the demo accounts. Idempotent: running twice leaves 3 members and 1 assignment."""

from uuid import UUID

import psycopg

from plait.assessment.store import seed_diane
from plait.catalog import catalog as activity_catalog
from plait.migrate import migrate
from plait.settings import Settings, load_env_file

DIANE_ID = UUID("00000000-0000-4000-8000-000000000001")
AMISHA_ID = UUID("00000000-0000-4000-8000-000000000002")
JORDAN_ID = UUID("00000000-0000-4000-8000-000000000003")

# account name (as used by the dev-token route) -> member id
ACCOUNTS = {"diane": DIANE_ID, "amisha": AMISHA_ID, "jordan": JORDAN_ID}

_MEMBERS = [
    (DIANE_ID, "Diane", "member"),
    (AMISHA_ID, "Amisha", "member"),
    (JORDAN_ID, "Jordan", "weaver"),
]


def seed(database_url: str) -> None:
    migrate(database_url)
    with psycopg.connect(database_url) as conn:
        for member_id, name, role in _MEMBERS:
            conn.execute(
                "insert into members (id, display_name, role, is_demo) values (%s, %s, %s, true) "
                "on conflict (id) do update set display_name = excluded.display_name, "
                "role = excluded.role, is_demo = true",
                (member_id, name, role),
            )
        conn.execute(
            "insert into weaver_assignments (weaver_id, member_id) values (%s, %s) "
            "on conflict (weaver_id, member_id) do nothing",
            (JORDAN_ID, DIANE_ID),
        )
        seed_diane(conn, DIANE_ID)
        activity_catalog.seed(conn)
        # Diane's membership add-ons (editable): seeded once, never reset.
        conn.execute("insert into member_add_ons (member_id, add_on) select %s, 'mend'"
                     " where not exists (select 1 from member_add_ons where member_id = %s)", (DIANE_ID, DIANE_ID))


if __name__ == "__main__":
    load_env_file()
    seed(Settings.from_env().database_url)
    print("seeded")
