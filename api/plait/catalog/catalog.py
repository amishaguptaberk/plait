"""Catalog validation, provenance, costs and seeding."""
import psycopg
from psycopg.types.json import Jsonb

from .data import CATALOG, CREDIT_USD, DEMO_INSTRUCTIONS, HOME_SAMPLE, MENU

DIFFICULTY = {"easy": 0, "moderate": 1, "hard": 2}
LOCATIONS = ("club", "home", "outdoors")
COST_TYPES = ("included", "free", "add_on_daily", "add_on_allowance", "credits", "usd")
ADD_ONS = ("mend",)


class CatalogError(ValueError):
    pass


def where(item: dict) -> str:
    if item["location"] == "club":
        return "at_plait"
    if item["location"] == "outdoors":
        return "outdoors"
    return "on_your_own"


def provenance(item: dict) -> dict:
    source = MENU if item["kind"] in ("class", "service", "clinical", "habit") else HOME_SAMPLE
    return {"name": source, "room": source, "duration": source, "pricing": source, "instructions": DEMO_INSTRUCTIONS}


def list_price_usd(cost: dict) -> int:
    """Comparable monthly USD value without any add-on: $10 a credit."""
    if cost["type"] in ("included", "free"):
        return 0
    if cost["type"] == "usd":
        return cost["usd"]
    return cost["credits"] * CREDIT_USD


def member_cost(cost: dict, add_ons: list[str]) -> dict:
    """What it costs this member: add-on items are included only with that add-on."""
    if cost["type"] in ("included", "free"):
        return {"type": cost["type"], "monthly_usd": 0, "credits": None}
    if cost["type"] in ("add_on_daily", "add_on_allowance") and cost["add_on"] in add_ons:
        return {"type": "included_with_add_on", "add_on": cost["add_on"], "monthly_usd": 0, "credits": None}
    if cost["type"] == "usd":
        return {"type": "usd", "monthly_usd": cost["usd"], "credits": None}
    return {"type": "credits", "monthly_usd": cost["credits"] * CREDIT_USD, "credits": cost["credits"]}


def validate(items: list[dict]) -> None:
    """Raise CatalogError naming the activity when an item or its easier alternative is wrong."""
    by_id = {i["id"]: i for i in items}
    if len(by_id) != len(items):
        raise CatalogError("activity ids must be unique")
    for item in items:
        name = item["id"]
        if item["difficulty"] not in DIFFICULTY:
            raise CatalogError(f"{name}: unknown difficulty {item['difficulty']!r}")
        if item["cost"]["type"] not in COST_TYPES:
            raise CatalogError(f"{name}: unknown cost type {item['cost']['type']!r}")
        if item["kind"] != "habit" and item["location"] not in LOCATIONS:
            raise CatalogError(f"{name}: unknown location {item['location']!r}")
        if not item.get("proposable", True) or item["difficulty"] == "easy":
            continue
        alt = by_id.get(item.get("easier_alternative"))
        if alt is None:
            raise CatalogError(f"{name}: easier alternative {item.get('easier_alternative')!r} is not in the catalog")
        if alt["strand"] != item["strand"]:
            raise CatalogError(f"{name}: easier alternative {alt['id']} is in a different strand")
        if DIFFICULTY[alt["difficulty"]] >= DIFFICULTY[item["difficulty"]]:
            raise CatalogError(f"{name}: easier alternative {alt['id']} is not easier")


def public(item: dict) -> dict:
    """An activity as the API returns it."""
    return {**{k: v for k, v in item.items() if k != "tags"}, "proposable": item.get("proposable", True),
            "where": where(item), "list_price_usd": list_price_usd(item["cost"]), "provenance": provenance(item)}


def seed(conn: psycopg.Connection, items: list[dict] = CATALOG) -> None:
    """Upsert the catalog; fails (and stores nothing) when validation fails."""
    validate(items)
    with conn.transaction():
        for item in items:
            conn.execute(
                "insert into activities (id, proposable, data) values (%s, %s, %s)"
                " on conflict (id) do update set proposable = excluded.proposable, data = excluded.data",
                (item["id"], item.get("proposable", True), Jsonb(item)),
            )


def load(conn: psycopg.Connection, proposable_only: bool = False) -> list[dict]:
    rows = conn.execute(
        "select data from activities" + (" where proposable" if proposable_only else "") + " order by id"
    ).fetchall()
    return [r[0] for r in rows]


def add_ons(conn: psycopg.Connection, member_id) -> list[str]:
    return [r[0] for r in conn.execute(
        "select add_on from member_add_ons where member_id = %s order by add_on", (member_id,)).fetchall()]


def set_add_ons(conn: psycopg.Connection, member_id, values: list[str]) -> list[str]:
    with conn.transaction():
        conn.execute("delete from member_add_ons where member_id = %s", (member_id,))
        for v in sorted(set(values)):
            conn.execute("insert into member_add_ons (member_id, add_on) values (%s, %s)", (member_id, v))
    return add_ons(conn, member_id)
