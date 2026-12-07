import dataclasses
import functools
from typing import Iterator
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request, Response
from pydantic import BaseModel

from plait.access import can_access_member
from plait.auth import InvalidToken, get_verifier, issue_dev_token
from plait.model_client import ModelClient, get_model_client
from plait.seed import ACCOUNTS
from plait.settings import Settings, load_env_file

load_env_file()

DEMO_HEADER = "X-Plait-Demo-Data"

app = FastAPI(title="Plait API")


def get_settings() -> Settings:
    return Settings.from_env()


def get_conn(settings: Settings = Depends(get_settings)) -> Iterator[psycopg.Connection]:
    with psycopg.connect(settings.database_url) as conn:
        yield conn


@functools.lru_cache(maxsize=8)
def _model_client_for(settings: Settings) -> ModelClient:
    return get_model_client(settings)


def get_model(settings: Settings = Depends(get_settings)) -> ModelClient:
    """One live client per distinct settings, not one per request."""
    return _model_client_for(settings)


@dataclasses.dataclass(frozen=True)
class Caller:
    id: UUID
    role: str
    display_name: str


def current_caller(
    request: Request,
    conn: psycopg.Connection = Depends(get_conn),
    settings: Settings = Depends(get_settings),
) -> Caller:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(401, "missing or malformed token")
    verifier = get_verifier(settings)
    try:
        subject = verifier.verify(token.strip())
    except InvalidToken:
        raise HTTPException(401, "invalid token") from None
    row = conn.execute(
        f"select id, role, display_name from members where {verifier.subject_column}::text = %s",
        (subject,),
    ).fetchone()
    if row is None:
        raise HTTPException(401, "unknown member")
    return Caller(*row)


def mark_demo_data(response: Response) -> None:
    response.headers[DEMO_HEADER] = "synthetic"


# Every route that carries member data goes on this router and gets the demo header.
member_data = APIRouter(prefix="/api", dependencies=[Depends(mark_demo_data)])


@member_data.get("/me")
def me(caller: Caller = Depends(current_caller)) -> dict:
    return {"id": str(caller.id), "role": caller.role, "display_name": caller.display_name}


@member_data.get("/members/{member_id}/summary")
def member_summary(
    member_id: UUID,
    caller: Caller = Depends(current_caller),
    conn: psycopg.Connection = Depends(get_conn),
) -> dict:
    if not can_access_member(conn, caller.id, caller.role, member_id):
        raise HTTPException(404, "not found")
    row = conn.execute("select display_name from members where id = %s", (member_id,)).fetchone()
    return {"id": str(member_id), "display_name": row[0]}


class TokenRequest(BaseModel):
    account: str


@app.get("/api/health")
def health(settings: Settings = Depends(get_settings)) -> dict:
    try:
        with psycopg.connect(settings.database_url, connect_timeout=2) as conn:
            conn.execute("select 1")
        database = "reachable"
    except psycopg.Error:
        database = "unreachable"
    return {"status": "ok", "database": database}


def not_in_production(settings: Settings = Depends(get_settings)) -> None:
    # Runs before body parsing and before the database connection is opened.
    if settings.env == "production":
        raise HTTPException(404, "not found")


@app.post("/api/dev/token", include_in_schema=False, dependencies=[Depends(not_in_production)])
def dev_token(
    body: TokenRequest,
    settings: Settings = Depends(get_settings),
    conn: psycopg.Connection = Depends(get_conn),
) -> dict:
    member_id = ACCOUNTS.get(body.account)
    if member_id is None:
        raise HTTPException(404, "not found")
    if conn.execute("select 1 from members where id = %s", (member_id,)).fetchone() is None:
        raise HTTPException(404, "not found")
    if not settings.dev_token_secret:
        raise HTTPException(500, "PLAIT_DEV_TOKEN_SECRET is not configured")
    return {"token": issue_dev_token(member_id, settings.dev_token_secret)}


# Feature routers register on member_data; import them before it is included.
import plait.assessment.routes  # noqa: E402,F401
import plait.catalog.routes  # noqa: E402,F401
import plait.week.routes  # noqa: E402,F401

app.include_router(member_data)

from plait.documents import build_router  # noqa: E402

app.include_router(build_router())

from plait.review import build_router as build_review_router  # noqa: E402

app.include_router(build_review_router())

from plait.measurements import build_router as build_measurements_router  # noqa: E402

app.include_router(build_measurements_router())

from plait.weaver import build_router as build_weaver_router  # noqa: E402

app.include_router(build_weaver_router())
