"""Dice luck against VP scatter (insights.luck_vp)."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

import insights  # noqa: E402


def anon(pid):
    return pid.startswith("guest")


class LuckVpTest(unittest.TestCase):
    def setUp(self):
        self.games = [
            {"id": "g1", "winner": "a", "players": [{"player": "a", "vp": 10}, {"player": "b", "vp": 7}, {"player": "guest-1", "vp": 5}]},
            {"id": "g2", "winner": "b", "players": [{"player": "a", "vp": 6}, {"player": "b", "vp": 12}]},
            {"id": "g3", "winner": "a", "players": [{"player": "a", "vp": 10}, {"player": "b", "vp": 8}]},
        ]
        st = lambda got, exp: {"resources_from_dice": got, "expected_from_dice": exp}
        self.replays = {
            "g1": {"players": {"a": st(30, 20), "b": st(25, 20), "guest-1": st(10, 20)}},  # ratios 1.5, 1.25, 0.5
            "g2": {"players": {"a": st(20, 20), "b": st(30, 20)}},
            "g3": {"players": {"a": st(20, 20), "b": st(20, 20)}},  # level table: both 50
        }

    def test_scale_is_relative_to_the_table(self):
        out = insights.luck_vp(self.games, self.replays, anon)
        pts = {(p["id"], p["pid"]): p for p in out["points"]}
        self.assertNotIn(("g1", "guest-1"), pts)  # guests set the scale but get no dot
        self.assertEqual(pts[("g1", "a")]["x"], 100.0)
        self.assertEqual(pts[("g1", "b")]["x"], 75.0)  # (1.25 - 0.5) / (1.5 - 0.5)
        self.assertEqual(pts[("g2", "a")]["x"], 0.0)
        self.assertEqual(pts[("g3", "a")]["x"], 50.0)
        self.assertEqual(len(out["points"]), 6)
        self.assertEqual(out["max_vp"], 12)
        self.assertEqual(out["fit"]["n"], 6)

    def test_game_without_replay_is_skipped(self):
        out = insights.luck_vp(self.games + [{"id": "g4", "winner": "a", "players": [{"player": "a", "vp": 10}]}], self.replays, anon)
        self.assertFalse(any(p["id"] == "g4" for p in out["points"]))


if __name__ == "__main__":
    unittest.main()
