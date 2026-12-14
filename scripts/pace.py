"""How long games take: game length and seconds per turn, overall, by table size and by player.

A game's length is duration_seconds in games.json: from TwoSheep's start time to the moment the finished game was
saved (import_twosheep.game_seconds). TwoSheep does not record when each move was made, so there is no time per
player, only per game; seconds per turn is the game's length over its turns (rolls), for the whole table.

The player rows are about the tables a player sat at, not their own turns: pace is the median, over their games, of
the game's seconds per turn divided by the median for games with the same number of seats in the view (1.08 = their
games ran 8% slower than usual for the table size), since bigger tables take longer a turn.

Front end: site/pace.js (the Games page) and the game page's opening line in site/app.js.
"""

from __future__ import annotations

import statistics as stt
from collections import defaultdict

KEY = "pace"
LIST = 3  # games in each of the longest and quickest lists


def timed(games):
    """(game, minutes, seconds per turn, seats) for every game with a length and a turn count."""
    out = []
    for g in games:
        secs, turns = g.get("duration_seconds"), g.get("turns")
        if secs and turns:
            out.append((g, secs / 60, secs / turns, len(g["players"])))
    return out


def r1(x):
    return None if x is None else round(x, 1)


def game_ref(g, minutes, spt):
    return {"id": g["id"], "minutes": r1(minutes), "turns": g["turns"], "seconds_per_turn": r1(spt),
            "seats": len(g["players"])}


def compute_view(games, replays, events, ctx, all_result=None):
    T = timed(games)
    if not T:
        return {"games": 0}
    by = defaultdict(list)
    for row in T:
        by[row[3]].append(row)
    seat_median = {s: stt.median(r[2] for r in rows) for s, rows in by.items()}
    players = {}
    for pid in ctx["pids"]:
        if ctx["is_anon"](pid):
            continue
        mine = [r for r in T if any(x["player"] == pid for x in r[0]["players"])]
        if not mine:
            continue
        rel = [r[2] / seat_median[r[3]] for r in mine]
        players[pid] = {"games": len(mine), "median_minutes": r1(stt.median(r[1] for r in mine)),
                        "median_seconds_per_turn": r1(stt.median(r[2] for r in mine)),
                        "pace": round(stt.median(rel), 3),
                        "hours": r1(sum(r[1] for r in mine) / 60)}
    by_len = sorted(T, key=lambda r: (r[1], r[0]["id"]))
    return {
        "games": len(T),
        "median_minutes": r1(stt.median(r[1] for r in T)),
        "median_seconds_per_turn": r1(stt.median(r[2] for r in T)),
        "hours": r1(sum(r[1] for r in T) / 60),
        "by_seats": [{"seats": s, "games": len(by[s]), "median_minutes": r1(stt.median(r[1] for r in by[s])),
                      "median_seconds_per_turn": r1(seat_median[s])} for s in sorted(by)],
        "longest": [game_ref(r[0], r[1], r[2]) for r in reversed(by_len[-LIST:])],
        "quickest": [game_ref(r[0], r[1], r[2]) for r in by_len[:LIST]],
        "players": players,
    }


def compute_all(games, replays, events, ctx):
    return compute_view(games, replays, events, ctx)
