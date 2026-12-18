"""The threat model's new-island signal, computed on the public board at each snapshot.

The local importer supplies legal settlement sites and each seat's eligible islands.
Buildings map corners to seats. Routes map ordered corner pairs to (seat, is_ship).
Only the resulting bonus VP per seat is needed for the dashboard build.
"""

from functools import lru_cache

MAX_SEGMENTS = 2
NEIGHBORS = ((1, 0), (0, 1), (-1, 1), (-1, 0), (0, -1), (1, -1))


def coastal_water(land):
    """Maps omit water tiles. Infer the one-hex ring around the visible land mask."""
    return {(x + dx, y + dy) for x, y in land for dx, dy in NEIGHBORS} - land


def touching(v):
    x, y, z = v
    return {(x - 1, y), (x, y - 1), (x, y) if x + y + z == 1 else (x - 1, y - 1)}


@lru_cache(maxsize=4096)
def exits(v):
    """Each public board corner has three neighbors. Cache only fixed geometry."""
    step = 1 if sum(v) == 1 else -1
    out = []
    for axis in range(3):
        w = list(v)
        w[axis] += step
        w = tuple(w)
        out.append((w, (min(v, w), max(v, w)), touching(v) & touching(w)))
    return out


def in_reach(seat, targets, *, buildings, routes, land, water, pirate):
    """Can the seat reach any eligible open corner with 0–2 new roads or ships?"""
    if not targets:
        return False
    own = {v for v, owner in buildings.items() if owner == seat}
    blocked = buildings.keys() - own
    # A building can start either kind. At another corner the route must keep
    # its type, even on a coastal edge where either piece would otherwise fit.
    frontier = {(v, ship) for v in own for ship in (False, True)}
    for edge, (owner, ship) in routes.items():
        if owner == seat:
            frontier.update((v, ship) for v in edge if v not in blocked)

    seen = set(frontier)
    for depth in range(MAX_SEGMENTS + 1):
        if any(v in targets for v, _ in frontier):
            return True
        if not frontier or depth == MAX_SEGMENTS:
            break
        next_frontier = set()
        for v, ship in frontier:
            for w, edge, borders in exits(v):
                if w in blocked or edge in routes or (w, ship) in seen:
                    continue
                if ship:
                    if pirate in borders or water.isdisjoint(borders):
                        continue
                elif land.isdisjoint(borders):
                    continue
                seen.add((w, ship))
                next_frontier.add((w, ship))
        frontier = next_frontier
    return False
