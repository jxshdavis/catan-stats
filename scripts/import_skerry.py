#!/usr/bin/env python3
"""Add fetched Faralon games (raw/skerry/) to data/games.json.

    python scripts/import_skerry.py            # dry run
    python scripts/import_skerry.py --write    # save

Games need at least 3 seats and 2 group members. Bot wins are skipped. Each seat’s stats profile identifies
the player. The importer adds each game once, keyed on "skerry_id". Faralon finds have their own rules
and are excluded from development card totals.
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402
from import_twosheep import MIN_PLAYERS, next_ids  # noqa: E402

RAW = build.ROOT / "raw" / "skerry"
# Faralon's sources of points, under the site's names
PARTS = {"crofts": "settlements", "beacons": "cities", "landmarks": "vp_cards", "night_watch": "largest_army",
         "long_route": "longest_road", "landings": "islands"}


def to_game(rec, known, tz):
    """Returns (game, None) or (None, why it was skipped)."""
    if len(rec["seats"]) < MIN_PLAYERS:
        return None, f"{len(rec['seats'])} players"
    rows, count = [], Counter()
    for i, s in enumerate(rec["seats"]):
        pid = s["who"] if s["who"] in known and not s["bot"] else None
        if pid is None:
            prefix = build.BOT_PREFIX if s["bot"] else build.GUEST_PREFIX
            count[prefix] += 1
            pid = f"{prefix}{count[prefix]}"
        rows.append({"player": pid, "seat": i + 1, "game_color": s["color"], "vp": s["points"],
                     "vp_breakdown": {PARTS[k]: v for k, v in s["parts"].items()}, "resources_from_dice": s["gained"]})
    if sum(not build.is_anon(r["player"]) for r in rows) < 2:
        return None, "fewer than 2 group members"
    if build.is_bot(rows[rec["winner"]]["player"]):
        return None, "a bot won"
    started = datetime.fromtimestamp(rec["started"] / 1000, tz=timezone.utc).astimezone(tz)
    return {
        "date": started.date().isoformat(), "platform": "skerry", "source": "skerry import", "skerry_id": rec["id"],
        "settings": {"vp_to_win": rec["target"], "expansion": "skerry", "scenario": rec["mode"], "notes": ""},
        "n_seats": len(rows), "turns": rec["turns"], "duration_seconds": max(1, round((rec["ended"] - rec["started"]) / 1000)),
        "winner": rows[rec["winner"]]["player"], "players": rows, "dice": {"counts": rec["rolls"]}, "events": None,
        "_started": started,
    }, None


def plan(players_doc, games_doc, records, tz):
    """Adds new games to games_doc in place. Returns (new games, {why: [ids]})."""
    known = {p["id"] for p in players_doc["players"]}
    have = {g.get("skerry_id") for g in games_doc["games"]}
    new, skipped = [], {}
    for rec in sorted(records, key=lambda r: r["started"]):
        if rec["id"] in have:
            continue
        game, why = to_game(rec, known, tz)
        if game:
            new.append(game)
        else:
            skipped.setdefault(why, []).append(rec["id"])
    next_ids(games_doc["games"], new)
    for g in new:
        games_doc["games"].append({"id": g["id"], **{k: v for k, v in g.items() if k != "id" and not k.startswith("_")}})
    games_doc["games"].sort(key=lambda g: (g["date"], g["id"]))
    return new, skipped


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--write", action="store_true", help="save to games.json (default: dry run)")
    ap.add_argument("--data", type=Path, default=build.DATA)
    ap.add_argument("--raw", type=Path, default=RAW)
    args = ap.parse_args(argv)
    path = args.data / "games.json"
    players_doc, games_doc = build.load_json(args.data / "players.json"), build.load_json(path)
    records = [build.load_json(p) for p in sorted(args.raw.glob("*.json"))]
    new, skipped = plan(players_doc, games_doc, records, datetime.now().astimezone().tzinfo)
    for g in new:
        print(f"new: {g['id']}  {g['skerry_id']}  " + ", ".join(f"{r['player']} {r['vp']}" for r in g["players"]) + f"  winner {g['winner']}")
    for why, ids in skipped.items():
        print(f"skipped ({why}): {', '.join(ids)}")
    print(f"{len(new)} new of {len(records)} fetched")
    errors, _ = build.validate(players_doc, games_doc)
    if errors:
        print("The result would not pass validation, so nothing was written:", *errors, sep="\n  ", file=sys.stderr)
        return 1
    if new and args.write:
        path.write_text(json.dumps(games_doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print("wrote data/games.json")
    elif new:
        print("Dry run. Run again with --write to save.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
