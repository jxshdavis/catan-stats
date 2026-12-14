"""Tests for scripts/pace.py (game length and seconds a turn) and the importer's game_seconds."""

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import build  # noqa: E402
import import_twosheep as imp  # noqa: E402
import pace  # noqa: E402

CTX = {"pids": ["ana", "ben", "cal"], "is_anon": build.is_anon}


def game(gid, seats, secs, turns):
    return {"id": gid, "turns": turns, "duration_seconds": secs,
            "players": [{"player": p} for p in seats]}


class PaceTest(unittest.TestCase):
    def test_overall_by_seats_and_lists(self):
        games = [game("a", ["ana", "ben", "cal"], 1800, 90),           # 20 s a turn
                 game("b", ["ana", "ben", "guest-1"], 2400, 80),       # 30 s
                 game("c", ["ana", "ben", "cal", "bot-1"], 3600, 90),  # 40 s
                 game("d", ["ben", "cal", "guest-1"], None, 70)]       # no length: left out
        v = pace.compute_view(games, {}, {}, CTX)
        self.assertEqual(v["games"], 3)
        self.assertEqual(v["median_minutes"], 40.0)
        self.assertEqual(v["median_seconds_per_turn"], 30.0)
        self.assertEqual(v["hours"], 2.2)
        self.assertEqual([(r["seats"], r["games"], r["median_seconds_per_turn"]) for r in v["by_seats"]],
                         [(3, 2, 25.0), (4, 1, 40.0)])
        self.assertEqual([r["id"] for r in v["longest"]], ["c", "b", "a"])
        self.assertEqual([r["id"] for r in v["quickest"]], ["a", "b", "c"])

    def test_player_pace_is_against_the_usual_for_the_table_size(self):
        games = [game("a", ["ana", "ben", "cal"], 1800, 90),
                 game("b", ["ben", "cal", "guest-1"], 2700, 90),
                 game("c", ["ana", "ben", "cal", "bot-1"], 3600, 90)]
        p = pace.compute_view(games, {}, {}, CTX)["players"]
        # 3 seats: 20 and 30 s, median 25. ana sat in the 20 s game (0.8) and the only 4-seat game (1.0).
        self.assertAlmostEqual(p["ana"]["pace"], 0.9)
        self.assertEqual(p["ana"]["games"], 2)
        self.assertNotIn("guest-1", p)
        self.assertNotIn("bot-1", p)

    def test_no_lengths(self):
        self.assertEqual(pace.compute_view([game("a", ["ana", "ben", "cal"], None, 50)], {}, {}, CTX), {"games": 0})

    def test_game_seconds_from_the_summary(self):
        rec = {"fields": {"c": 1797276221}, "update_time": "2026-12-14T20:04:16.173353Z"}
        self.assertEqual(imp.game_seconds(rec), 2435)
        self.assertIsNone(imp.game_seconds({"fields": {"c": 1797276221}}))
        self.assertIsNone(imp.game_seconds({"fields": {"c": 1797276221}, "update_time": "2026-12-14T19:00:00Z"}))

    def test_validation(self):
        players = {"players": [{"id": "ana", "color_slot": 1}, {"id": "ben", "color_slot": 2}]}
        g = {"id": "g1", "date": "2026-01-01", "winner": "ana", "duration_seconds": -5,
             "players": [{"player": "ana", "vp": 10}, {"player": "ben", "vp": 6}]}
        errors, _ = build.validate(players, {"games": [g]})
        self.assertTrue(any("duration_seconds" in e for e in errors))
        g["duration_seconds"] = 1200
        errors, _ = build.validate(players, {"games": [g]})
        self.assertFalse(any("duration_seconds" in e for e in errors))


if __name__ == "__main__":
    unittest.main()
