"""Island bonus routes on a synthetic public board."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

import island_reach  # noqa: E402


# D -- A follows the first island's coast. A -- B -- C crosses open
# water to a legal site on the second island, with no water tiles stored.
D, A, B, C = (1, 0, 1), (0, 0, 1), (0, 0, 2), (-1, 0, 2)
LAND = {(0, 0), (-2, 0)}


def connected(buildings, routes, *, pirate=None, land=LAND, ships=True, targets=(C,)):
    water = island_reach.coastal_water(land) if ships else set()
    return island_reach.in_reach(0, set(targets), land=land, water=water, pirate=pirate,
                                 buildings=buildings, routes=routes)


class IslandReachTests(unittest.TestCase):
    def test_zero_one_two_and_three_more_segments(self):
        self.assertTrue(connected({}, {(C, B): (0, True)}))
        self.assertTrue(connected({}, {(A, B): (0, True)}))
        self.assertTrue(connected({A: 0}, {}))
        self.assertFalse(connected({D: 0}, {}))
        self.assertFalse(connected({A: 0}, {}, targets=()))

    def test_water_is_inferred_but_bounded(self):
        water = island_reach.coastal_water(LAND)
        self.assertIn((-1, 0), water)
        self.assertNotIn((0, 0), water)
        self.assertNotIn((0, 2), water)
        self.assertFalse(connected({A: 0}, {}, ships=False))

    def test_no_switch_to_ship_at_an_empty_corner(self):
        road = {(A, D): (0, False)}
        self.assertFalse(connected({}, road))
        self.assertTrue(connected({A: 0}, road))
        self.assertTrue(connected({}, {(A, D): (0, True)}))

    def test_ship_cannot_continue_as_an_inland_road(self):
        land = {(0, -1), (-1, 0), (-1, -1)}
        self.assertFalse(connected({}, {(A, D): (0, True)}, land=land))
        self.assertTrue(connected({}, {(A, D): (0, False)}, land=land))

    def test_opponents_can_block_a_side_or_cut_a_route(self):
        own = {(A, D): (0, True)}
        self.assertTrue(connected({}, own))
        self.assertFalse(connected({}, {**own, (C, B): (1, True)}))
        self.assertFalse(connected({B: 1}, own))
        self.assertFalse(connected({A: 1}, own))

    def test_pirate_blocks_new_ships_only(self):
        self.assertFalse(connected({A: 0}, {}, pirate=(-1, 0)))
        self.assertTrue(connected({A: 0}, {}, pirate=(1, 0)))
        self.assertTrue(connected({}, {(C, B): (0, True)}, pirate=(-1, 0)))
        self.assertTrue(connected({A: 0}, {}, pirate=(-1, 0), land={(0, -1), (-1, -1)}))
