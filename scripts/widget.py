"""Data for the phone widget: dist/data/widget.json, read by widget/catan-night.js (a Scriptable script).

A phone widget can't load stats.json (about 10 MB), so the build writes only what the widget shows, in a few KB:
the leaderboard as the home page ranks it, the latest game with its label and recap headline, and the site's
light and dark colors, read from site/styles.css so the widget keeps up when the palette changes. Names come in
already chosen (build.py passes name_of), so they follow site.json's player_names like the rest of the site.

SCHEMA goes up when a field changes meaning or goes away, and the script refuses data newer than it knows.
"""

from __future__ import annotations

import re

SCHEMA = 1
THEME_KEYS = ("page", "ink", "ink-2", "muted", "hair", "good", "tc-orange")


def palettes(css: str):
    """The site's hex custom properties as (light, dark) dicts, keyed without the leading --: the first `:root {`
    block of site/styles.css is the light theme and `:root[data-theme="dark"] {` the dark one."""
    def block(opening):
        i = css.find(opening)
        if i < 0:
            return {}
        start = i + len(opening)
        return dict(re.findall(r"--([\w-]+):\s*(#[0-9a-fA-F]{6})\b", css[start:css.find("}", start)]))
    return block(":root {"), block(':root[data-theme="dark"] {')


def data(stats: dict, css: str, name_of) -> dict:
    """widget.json from the build's stats (all games). name_of(player id) gives the name the site shows."""
    view = stats["views"]["all"]
    light, dark = palettes(css)

    def colors(p):
        key = f"tc-{p['color']}" if p.get("color") else f"p{p.get('color_slot') or 1}"
        return [light.get(key), dark.get(key)]

    ranked = sorted((p for p in view["players"] if p["games"]), key=lambda p: p["leaderboard_rank"])
    board = [{
        "id": p["id"],
        "name": p["name"],
        "rank": p["leaderboard_rank"],
        "move": None if p.get("rank_prev") is None else p["rank_prev"] - p["leaderboard_rank"],
        "above": round(p["above_expected"], 2),
        "wins": p["wins"],
        "games": p["games"],
        "on_fire": bool((p.get("recent") or {}).get("on_fire")),
        "color": colors(p),
    } for p in ranked]

    latest = None
    if view["games"]:
        g = max(view["games"], key=lambda x: x["index"])
        finish = sorted(g["players"], key=lambda r: r["rank"])
        win = finish[0]
        gain = win.get("above_expected")
        latest = {
            "id": g["id"],
            "number": g["number"],
            "date": g["date"],
            "type": g.get("type_label"),
            "tag": ((stats.get("stories") or {}).get(g["id"]) or {}).get("tag"),
            "headline": ((stats.get("recaps") or {}).get(g["id"]) or {}).get("headline"),
            "winner": g["winner"],
            "gain": round(gain, 2) if isinstance(gain, (int, float)) else None,
            "finish": [{"id": r["player"], "name": name_of(r["player"]), "vp": r["vp"]} for r in finish],
        }

    return {
        "schema": SCHEMA,
        "generated_at": stats.get("generated_at"),
        "title": (stats.get("site") or {}).get("title") or "Faralon Stats",
        "games": len(view["games"]),
        "leaderboard": board,
        "latest": latest,
        "theme": {"light": {k: light.get(k) for k in THEME_KEYS}, "dark": {k: dark.get(k) for k in THEME_KEYS}},
    }
