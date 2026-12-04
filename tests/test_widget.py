"""Tests for the phone widget's data (scripts/widget.py and build.add_widget), on synthetic games.

    python -m unittest discover -s tests
"""

import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import build  # noqa: E402
import widget  # noqa: E402

PLAYERS = {"players": [{"id": "ana", "initials": "AN", "color_slot": 1},
                       {"id": "ben", "initials": "BE", "color_slot": 2},
                       {"id": "cat", "initials": "CA", "color_slot": 3}]}


def game(i, winner, vps, colors=None):
    """Game i on 2026-01-0i: vps maps seat ids (guests included) to VP."""
    return {"id": f"g{i}", "date": f"2026-01-0{i}", "winner": winner,
            "players": [{"player": p, "vp": v, **({"game_color": colors[p]} if colors and p in colors else {})}
                        for p, v in vps.items()]}


GAMES = {"games": [
    game(1, "ana", {"ana": 10, "ben": 7, "cat": 5}, colors={"ana": "red"}),
    game(2, "ana", {"ana": 10, "ben": 8, "cat": 6}),
    game(3, "ben", {"ben": 10, "guest-1": 9, "ana": 9, "cat": 4}),
]}


def stats_for(games=GAMES):
    stats = build.compute_views(PLAYERS, games, "initials")
    stats["site"] = {"title": "Test Night"}
    return stats


def make(stats):
    with tempfile.TemporaryDirectory() as d:
        out = Path(d)
        (out / "data").mkdir()
        doc = build.add_widget(stats, out)
        raw = (out / "data" / "widget.json").read_text(encoding="utf-8")
    return doc, raw


class Palettes(unittest.TestCase):
    def test_reads_the_light_and_dark_blocks(self):
        css = ':root {\n  --ink: #111111; --tc-red: #aa0000;\n  --font: "Inter";\n}\n' \
              '@media (prefers-color-scheme: dark) { :root:where(x) { --ink: #999999; } }\n' \
              ':root[data-theme="dark"] {\n  --ink: #eeeeee; --tc-red: #ff5555;\n}\n'
        light, dark = widget.palettes(css)
        self.assertEqual(light, {"ink": "#111111", "tc-red": "#aa0000"})
        self.assertEqual(dark, {"ink": "#eeeeee", "tc-red": "#ff5555"})

    def test_the_site_stylesheet_has_every_color_the_widget_uses(self):
        light, dark = widget.palettes((ROOT / "site" / "styles.css").read_text(encoding="utf-8"))
        colors = ["black", "white", "green", "blue", "teal", "orange", "yellow", "red", "pink", "purple"]
        wanted = set(widget.THEME_KEYS) | {f"tc-{c}" for c in colors} | {f"p{i}" for i in range(1, 9)}
        self.assertEqual(wanted - set(light), set())
        self.assertEqual(wanted - set(dark), set())


class WidgetData(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.doc, cls.raw = make(stats_for())

    def test_leaderboard_follows_the_site_ranking(self):
        view = stats_for()["views"]["all"]
        site = sorted((p for p in view["players"] if p["games"]), key=lambda p: p["leaderboard_rank"])
        self.assertEqual([p["id"] for p in self.doc["leaderboard"]], [p["id"] for p in site])
        self.assertEqual([p["rank"] for p in self.doc["leaderboard"]], [1, 2, 3])
        self.assertEqual([p["name"] for p in self.doc["leaderboard"]], [p["name"] for p in site])

    def test_move_is_places_gained_since_the_last_game(self):
        view = stats_for()["views"]["all"]
        for row in self.doc["leaderboard"]:
            p = next(x for x in view["players"] if x["id"] == row["id"])
            self.assertEqual(row["move"], p["rank_prev"] - p["leaderboard_rank"])
            self.assertAlmostEqual(row["above"], p["above_expected"], places=2)
            self.assertEqual((row["wins"], row["games"]), (p["wins"], p["games"]))

    def test_latest_game_is_the_newest_with_its_finishing_order(self):
        g = self.doc["latest"]
        self.assertEqual((g["id"], g["number"], g["date"], g["winner"]), ("g3", 3, "2026-01-03", "ben"))
        self.assertEqual([(r["name"], r["vp"]) for r in g["finish"]], [("BE", 10), ("AN", 9), ("Guest", 9), ("CA", 4)])
        self.assertGreater(g["gain"], 0)
        # Players tied on VP keep the order of the site's own game row.
        row = next(x for x in stats_for()["views"]["all"]["games"] if x["id"] == "g3")
        self.assertEqual([r["id"] for r in g["finish"]], [r["player"] for r in sorted(row["players"], key=lambda r: r["rank"])])

    def test_no_story_or_recap_leaves_tag_and_headline_empty(self):
        self.assertIsNone(self.doc["latest"]["tag"])
        self.assertIsNone(self.doc["latest"]["headline"])

    def test_story_and_recap_are_used_when_there(self):
        stats = stats_for()
        stats["stories"] = {"g3": {"tag": "close"}}
        stats["recaps"] = {"g3": {"headline": "BE Holds On", "recap": "..."}}
        doc, _ = make(stats)
        self.assertEqual((doc["latest"]["tag"], doc["latest"]["headline"]), ("close", "BE Holds On"))

    def test_colors_are_the_sites_light_and_dark_pairs(self):
        light, dark = widget.palettes((ROOT / "site" / "styles.css").read_text(encoding="utf-8"))
        rows = {p["id"]: p for p in self.doc["leaderboard"]}
        view = {p["id"]: p for p in stats_for()["views"]["all"]["players"]}
        self.assertEqual(rows["ana"]["color"], [light["tc-red"], dark["tc-red"]])  # her recorded piece color
        cat = view["cat"]["color"]  # none recorded: the build gives her a free one, as the site shows
        self.assertEqual(rows["cat"]["color"], [light[f"tc-{cat}"], dark[f"tc-{cat}"]])
        self.assertEqual(self.doc["theme"]["dark"]["page"], dark["page"])

    def test_without_a_piece_color_the_slot_color(self):
        stats = {"views": {"all": {"games": [], "players": [
            {"id": "x", "name": "X", "games": 1, "leaderboard_rank": 1, "rank_prev": None, "above_expected": 0.5,
             "wins": 1, "color": None, "color_slot": 3, "recent": {}}]}}}
        doc = widget.data(stats, ":root { --p3: #123456; }\n:root[data-theme=\"dark\"] { --p3: #abcdef; }", str)
        self.assertEqual(doc["leaderboard"][0]["color"], ["#123456", "#abcdef"])
        self.assertIsNone(doc["leaderboard"][0]["move"])  # first game: shown as new

    def test_small_file_with_schema_title_and_count(self):
        self.assertEqual(json.loads(self.raw), self.doc)
        self.assertLess(len(self.raw.encode("utf-8")), 4000)
        self.assertEqual((self.doc["schema"], self.doc["title"], self.doc["games"]), (widget.SCHEMA, "Test Night", 3))

    def test_no_games(self):
        doc, _ = make(stats_for({"games": []}))
        self.assertEqual((doc["leaderboard"], doc["latest"], doc["games"]), ([], None, 0))


if __name__ == "__main__":
    unittest.main()
