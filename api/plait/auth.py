"""Token verification. Dev tokens locally; a Supabase JWT verifier can be selected by config."""

from datetime import datetime, timedelta, timezone
from typing import Protocol
from uuid import UUID

import jwt

from plait.settings import Settings

DEV_TOKEN_TTL = timedelta(hours=12)


class InvalidToken(Exception):
    pass


class TokenVerifier(Protocol):
    # Column of `members` that the verified subject is matched against.
    subject_column: str

    def verify(self, token: str) -> str:
        """Return the subject of a valid token, or raise InvalidToken."""


def issue_dev_token(member_id: UUID, secret: str, ttl: timedelta = DEV_TOKEN_TTL) -> str:
    exp = datetime.now(timezone.utc) + ttl
    return jwt.encode({"sub": str(member_id), "exp": exp}, secret, algorithm="HS256")


class DevTokenVerifier:
    subject_column = "id"

    def __init__(self, secret: str):
        if not secret:
            raise RuntimeError("PLAIT_DEV_TOKEN_SECRET is required for the dev verifier")
        self._secret = secret

    def verify(self, token: str) -> str:
        try:
            claims = jwt.decode(
                token, self._secret, algorithms=["HS256"], options={"require": ["exp", "sub"]}
            )
            return str(UUID(claims["sub"]))
        except (jwt.PyJWTError, ValueError, TypeError) as exc:
            raise InvalidToken("invalid token") from exc


class SupabaseJwtVerifier:
    subject_column = "auth_subject"

    def __init__(self, secret: str):
        if not secret:
            raise RuntimeError("SUPABASE_JWT_SECRET is required for the supabase verifier")
        self._secret = secret

    def verify(self, token: str) -> str:
        try:
            claims = jwt.decode(
                token,
                self._secret,
                algorithms=["HS256"],
                audience="authenticated",
                options={"require": ["exp", "sub"]},
            )
            return str(claims["sub"])
        except (jwt.PyJWTError, KeyError) as exc:
            raise InvalidToken("invalid token") from exc


def get_verifier(settings: Settings) -> TokenVerifier:
    if settings.auth_verifier == "supabase":
        return SupabaseJwtVerifier(settings.supabase_jwt_secret)
    if settings.auth_verifier == "dev":
        return DevTokenVerifier(settings.dev_token_secret)
    raise RuntimeError(f"unknown PLAIT_AUTH_VERIFIER {settings.auth_verifier!r}")
