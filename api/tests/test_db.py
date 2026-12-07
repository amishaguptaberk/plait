import psycopg

from plait.migrate import migrate
from plait.seed import seed


def _schema(url):
    with psycopg.connect(url) as conn:
        cols = conn.execute(
            "select table_name, column_name, data_type from information_schema.columns "
            "where table_schema = 'public' order by 1, 2"
        ).fetchall()
        names = conn.execute("select name from schema_migrations order by name").fetchall()
    return cols, names


def test_migrations_apply_once_and_second_run_changes_nothing(scratch_database_url):
    first = migrate(scratch_database_url)
    assert first and first == sorted(first)
    assert all(n[:14].isdigit() and n[14] == "_" for n in first)
    before = _schema(scratch_database_url)
    assert migrate(scratch_database_url) == []
    assert _schema(scratch_database_url) == before


def test_seed_twice_leaves_three_members_one_assignment(scratch_database_url):
    seed(scratch_database_url)
    seed(scratch_database_url)
    with psycopg.connect(scratch_database_url) as conn:
        assert conn.execute("select count(*) from members").fetchone()[0] == 3
        assert conn.execute("select count(*) from weaver_assignments").fetchone()[0] == 1
        rows = conn.execute("select display_name, role, is_demo from members order by display_name").fetchall()
        assert rows == [("Amisha", "member", True), ("Diane", "member", True), ("Jordan", "weaver", True)]
        assigned = conn.execute(
            "select w.display_name, m.display_name from weaver_assignments a "
            "join members w on w.id = a.weaver_id join members m on m.id = a.member_id"
        ).fetchall()
        assert assigned == [("Jordan", "Diane")]


def test_assignment_pair_is_unique_and_role_is_checked(scratch_database_url):
    import pytest
    from plait.seed import DIANE_ID, JORDAN_ID

    seed(scratch_database_url)
    with psycopg.connect(scratch_database_url) as conn:
        with pytest.raises(psycopg.errors.UniqueViolation):
            conn.execute("insert into weaver_assignments values (%s, %s)", (JORDAN_ID, DIANE_ID))
    with psycopg.connect(scratch_database_url) as conn:
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("insert into members (display_name, role) values ('x', 'admin')")


def test_assignment_requires_weaver_and_member(scratch_database_url):
    import pytest
    from plait.seed import AMISHA_ID, DIANE_ID, JORDAN_ID

    seed(scratch_database_url)
    bad_pairs = [(DIANE_ID, AMISHA_ID), (JORDAN_ID, JORDAN_ID), (DIANE_ID, JORDAN_ID)]
    for weaver_id, member_id in bad_pairs:
        with psycopg.connect(scratch_database_url) as conn:
            with pytest.raises(psycopg.errors.ForeignKeyViolation):
                conn.execute(
                    "insert into weaver_assignments (weaver_id, member_id) values (%s, %s)",
                    (weaver_id, member_id),
                )


def test_concurrent_migrate_runs_apply_each_migration_once(scratch_database_url):
    from concurrent.futures import ThreadPoolExecutor

    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(lambda _: migrate(scratch_database_url), range(4)))
    applied = [name for r in results for name in r]
    assert len(applied) == len(set(applied)) and applied
