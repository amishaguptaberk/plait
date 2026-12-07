"""The single authorization rule for member data."""

from uuid import UUID

import psycopg


def can_access_member(conn: psycopg.Connection, caller_id: UUID, caller_role: str, member_id: UUID) -> bool:
    """True if the caller is that member, or a Weaver assigned to that member.

    Every member-data route must use this. Callers that fail get 404, never 403, so the
    API does not reveal which members exist. 403 is reserved for an assigned Weaver
    attempting a member-only action (not needed yet).
    """
    if caller_role == "member":
        return caller_id == member_id
    if caller_role == "weaver":
        row = conn.execute(
            "select 1 from weaver_assignments where weaver_id = %s and member_id = %s",
            (caller_id, member_id),
        ).fetchone()
        return row is not None
    return False
