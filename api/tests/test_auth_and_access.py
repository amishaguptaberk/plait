from datetime import timedelta

import jwt

from plait.auth import issue_dev_token
from plait.seed import AMISHA_ID, DIANE_ID, JORDAN_ID
from tests.conftest import TEST_SECRET


def test_me_without_token_is_401(anon_client):
    assert anon_client.get("/api/me").status_code == 401


def test_me_returns_caller(diane_client):
    r = diane_client.get("/api/me")
    assert r.status_code == 200
    assert r.json() == {"id": str(DIANE_ID), "role": "member", "display_name": "Diane"}


def test_me_for_weaver(jordan_client):
    assert jordan_client.get("/api/me").json()["role"] == "weaver"


def test_bad_tokens_are_401(anon_client):
    good = issue_dev_token(DIANE_ID, TEST_SECRET)
    head, payload, _sig = good.split(".")
    cases = {
        "malformed": "not-a-jwt",
        "tampered": f"{head}.{payload}.AAAA{good[-10:]}",
        "wrong secret": issue_dev_token(DIANE_ID, "another-secret-another-secret-123456"),
        "expired": issue_dev_token(DIANE_ID, TEST_SECRET, ttl=timedelta(seconds=-5)),
        "alg none": jwt.encode({"sub": str(DIANE_ID), "exp": 4102444800}, None, algorithm="none"),
        "hs512 same secret": jwt.encode(
            {"sub": str(DIANE_ID), "exp": 4102444800}, TEST_SECRET, algorithm="HS512"
        ),
        "no exp": jwt.encode({"sub": str(DIANE_ID)}, TEST_SECRET, algorithm="HS256"),
    }
    for name, token in cases.items():
        r = anon_client.get("/api/me", headers={"Authorization": f"Bearer {token}"})
        assert r.status_code == 401, name
    r = anon_client.get("/api/me", headers={"Authorization": f"Basic {good}"})
    assert r.status_code == 401


def test_valid_token_for_unknown_member_is_401(anon_client):
    import uuid

    token = issue_dev_token(uuid.uuid4(), TEST_SECRET)
    r = anon_client.get("/api/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 401


def test_member_summary_access_matrix(diane_client, amisha_client, jordan_client, make_member):
    assert diane_client.get(f"/api/members/{DIANE_ID}/summary").status_code == 200
    assert diane_client.get(f"/api/members/{AMISHA_ID}/summary").status_code == 404
    assert amisha_client.get(f"/api/members/{DIANE_ID}/summary").status_code == 404
    r = jordan_client.get(f"/api/members/{DIANE_ID}/summary")
    assert r.status_code == 200
    assert r.json() == {"id": str(DIANE_ID), "display_name": "Diane"}
    assert jordan_client.get(f"/api/members/{AMISHA_ID}/summary").status_code == 404
    _, other_weaver = make_member("weaver")
    assert other_weaver.get(f"/api/members/{DIANE_ID}/summary").status_code == 404


def test_member_data_responses_carry_demo_header(diane_client):
    for path in ("/api/me", f"/api/members/{DIANE_ID}/summary"):
        assert diane_client.get(path).headers["X-Plait-Demo-Data"] == "synthetic"


def test_dev_token_route_issues_tokens_for_seeded_accounts(anon_client):
    r = anon_client.post("/api/dev/token", json={"account": "jordan"})
    assert r.status_code == 200
    me = anon_client.get("/api/me", headers={"Authorization": f"Bearer {r.json()['token']}"})
    assert me.json()["display_name"] == "Jordan"
    assert anon_client.post("/api/dev/token", json={"account": "mallory"}).status_code == 404


def test_dev_token_route_is_404_in_production(anon_client, monkeypatch):
    monkeypatch.setenv("PLAIT_ENV", "production")
    post = anon_client.post
    assert post("/api/dev/token", json={"account": "diane"}).status_code == 404
    assert post("/api/dev/token").status_code == 404  # no body
    assert post("/api/dev/token", json={"nope": 1}).status_code == 404  # invalid body
    assert post("/api/dev/token", json={"account": "mallory"}).status_code == 404
    monkeypatch.setenv("DATABASE_URL", "postgresql://localhost:1/nope")  # DB down
    assert post("/api/dev/token", json={"account": "diane"}).status_code == 404


def test_dev_token_route_is_not_in_openapi_schema():
    from plait.app import app

    assert "/api/dev/token" not in app.openapi()["paths"]


def test_supabase_verifier_selectable_by_config(anon_client, monkeypatch, database_url):
    import psycopg

    monkeypatch.setenv("PLAIT_AUTH_VERIFIER", "supabase")
    monkeypatch.setenv("SUPABASE_JWT_SECRET", "supabase-test-secret-0123456789abcdef")
    with psycopg.connect(database_url) as conn:
        conn.execute("update members set auth_subject = 'sb-diane' where id = %s", (DIANE_ID,))
    try:
        ok = jwt.encode(
            {"sub": "sb-diane", "aud": "authenticated",
             "exp": jwt.api_jwt.datetime.now(jwt.api_jwt.timezone.utc) + timedelta(hours=1)},
            "supabase-test-secret-0123456789abcdef", algorithm="HS256",
        )
        r = anon_client.get("/api/me", headers={"Authorization": f"Bearer {ok}"})
        assert r.status_code == 200 and r.json()["display_name"] == "Diane"
        dev_token = issue_dev_token(DIANE_ID, TEST_SECRET)
        r = anon_client.get("/api/me", headers={"Authorization": f"Bearer {dev_token}"})
        assert r.status_code == 401
    finally:
        with psycopg.connect(database_url) as conn:
            conn.execute("update members set auth_subject = null where id = %s", (DIANE_ID,))


def test_health_reports_database(anon_client, monkeypatch):
    assert anon_client.get("/api/health").json() == {"status": "ok", "database": "reachable"}
    monkeypatch.setenv("DATABASE_URL", "postgresql://localhost:1/nope")
    assert anon_client.get("/api/health").json() == {"status": "ok", "database": "unreachable"}
