"""Losing runs on the leaderboard (build.py loss_streak)."""

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import build  # noqa: E402


def g(gid, date, winner, seats):
    return {"id": gid, "date": date, "winner": winner,
            "players": [{"player": p, "vp": 10 if p == winner else 6} for p in seats]}


class LossStreakTest(unittest.TestCase):
    def test_games_lost_in_a_row(self):
        players = {"players": [{"id": "ana", "color_slot": 1}, {"id": "ben", "color_slot": 2}, {"id": "cal", "color_slot": 3}]}
        games = {"games": [g("g1", "2026-01-01", "ana", ["ana", "ben", "cal"]),
                           g("g2", "2026-01-02", "ben", ["ana", "ben", "cal"]),
                           g("g3", "2026-01-03", "cal", ["ana", "ben", "cal"]),
                           g("g4", "2026-01-04", "ben", ["ben", "cal", "guest-1"])]}  # ana sat out
        ps = {p["id"]: p for p in build.compute(players, games["games"], {x["id"]: i for i, x in enumerate(games["games"], 1)})["players"]}
        self.assertEqual(ps["ana"]["streak"], -2)  # lost g2 and g3; a game sat out doesn't count
        self.assertEqual(ps["ben"]["streak"], 1)  # won the latest game
        self.assertEqual(ps["cal"]["streak"], -1)


if __name__ == "__main__":
    unittest.main()
