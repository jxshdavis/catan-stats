"""Faralon imports and dashboard labels. Synthetic data only."""
import sys
import unittest
from datetime import timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import build  # noqa: E402
import import_skerry as sk  # noqa: E402

PLAYERS = {"players": [{"id": "aa", "aliases": ["A"], "color_slot": 1}, {"id": "bb", "aliases": ["B"], "color_slot": 2}]}


def seat(who, color, points, bot=False):
    return {"who": who, "name": who or "x", "color": color, "bot": bot, "points": points, "gained": 40,
            "parts": {"crofts": points - 2, "beacons": 0, "landings": 2, "long_route": 0, "night_watch": 0, "landmarks": 0}}


def record(rid="ABCD-m1", seats=None, winner=0, started=1_790_000_000_000):
    return {"id": rid, "started": started, "ended": started + 1_800_000, "mode": "archipelago", "target": 14, "turns": 11,
            "winner": winner, "rolls": {str(n): 1 for n in range(2, 13)},
            "seats": seats or [seat("aa", "red", 14), seat("bb", "blue", 9), seat(None, "white", 7)]}


class FaralonImport(unittest.TestCase):
    def run_plan(self, *records, games=None):
        doc = {"games": games or []}
        return doc, *sk.plan(PLAYERS, doc, records, timezone.utc)

    def test_adds_a_valid_game_once(self):
        doc, new, _ = self.run_plan(record())
        self.assertEqual(len(new), 1)
        self.assertEqual(build.validate(PLAYERS, doc), ([], []))
        self.assertEqual([r["player"] for r in doc["games"][0]["players"]], ["aa", "bb", "guest-1"])
        self.assertEqual(sk.plan(PLAYERS, doc, [record()], timezone.utc)[0], [])

    def test_custom_red_shades_count_under_the_same_base_color(self):
        records = []
        for i, hue in enumerate([348, 358, 0, 8]):
            game = record(f"REDX-m{i}")
            game["seats"][0].update(name=f"Alias {i}", tint={"h": hue, "s": 60 + 10*i, "l": 49 + 6*i})
            records.append(game)
        doc, new, _ = self.run_plan(*records)
        self.assertEqual([game["players"][0]["game_color"] for game in new], ["red"] * 4)
        stats = build.compute_views(PLAYERS, doc, fast=True)
        for key in ["all", "skerry"]:
            player = next(p for p in stats["views"][key]["players"] if p["id"] == "aa")
            self.assertEqual(player["by_color"], {"red": 4})

    def test_skips_games_that_do_not_count(self):
        cases = {"2 players": record(seats=[seat("aa", "red", 14), seat("bb", "blue", 9)]),
                 "fewer than 2 group members": record(seats=[seat("aa", "red", 14), seat(None, "blue", 9), seat("aa", "white", 7, bot=True)]),
                 "a bot won": record(seats=[seat("aa", "red", 9), seat("bb", "blue", 9), seat(None, "white", 14, bot=True)], winner=2)}
        for why, rec in cases.items():
            self.assertEqual(list(self.run_plan(rec)[2]), [why])

    def test_club_islands_import_as_a_new_skerry_game(self):
        doc, new, _ = self.run_plan({**record(), "mode": "archive", "deal": 3, "rules": 2})
        self.assertEqual(new[0]["settings"]["scenario"], "archive")
        self.assertEqual(new[0]["settings"]["expansion"], "skerry")
        self.assertEqual(build.validate(PLAYERS, doc), ([], []))

    def test_faralon_labels_keep_existing_game_and_filter_ids(self):
        modes = {"archive": "Club islands", "archipelago": "Free islands", "mainland": "One island"}
        doc, new, _ = self.run_plan(*({**record(f"ABCD-m{i}"), "mode": m} for i, m in enumerate(modes)))
        self.assertEqual({g["skerry_id"] for g in new}, {"ABCD-m0", "ABCD-m1", "ABCD-m2"})
        stats = build.compute_views(PLAYERS, doc, fast=True)
        labels = {v["key"]: v["label"] for v in stats["view_list"]}
        self.assertEqual(labels["skerry"], "Faralon")
        self.assertEqual(labels["skerry+3p"], "Faralon")
        for game in stats["views"]["all"]["games"]:
            self.assertEqual(game["platform"], "skerry")
            self.assertEqual(game["type_label"], f"Faralon: {modes[game['scenario']]}")

    def test_ids_continue_after_that_days_games(self):
        day = sk.to_game(record(), {"aa", "bb"}, timezone.utc)[0]["date"]
        doc, new, _ = self.run_plan(record(), games=[{"id": f"{day}-a", "date": day}])
        self.assertEqual(new[0]["id"], f"{day}-b")


if __name__ == "__main__":
    unittest.main()
