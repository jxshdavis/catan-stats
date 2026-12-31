#!/usr/bin/env python3
"""Save finished Faralon games to raw/skerry/ (not committed), one JSON file each.

    python scripts/fetch_skerry.py

Needs SKERRY_URL and SKERRY_KEY in .env. Games already saved are not fetched again.
"""
from __future__ import annotations

import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw" / "skerry"


def settings(path=ROOT / ".env"):
    env = {}
    for line in path.read_text(encoding="utf-8").splitlines() if path.exists() else []:
        key, eq, value = line.strip().partition("=")
        if eq and not key.startswith("#"):
            env[key.strip()] = value.strip().strip("\"'")
    return {k: os.environ.get(k) or env.get(k) for k in ("SKERRY_URL", "SKERRY_KEY")}


def main() -> int:
    env = settings()
    if not all(env.values()):
        print("error: set SKERRY_URL and SKERRY_KEY in .env", file=sys.stderr)
        return 1

    def get(path):
        req = urllib.request.Request(env["SKERRY_URL"].rstrip("/") + path,
                                     headers={"Authorization": f"Bearer {env['SKERRY_KEY']}", "User-Agent": "skerry-stats"})
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r)

    RAW.mkdir(parents=True, exist_ok=True)
    saved = 0
    try:
        games = get("/api/games")["games"]
        for g in games:
            if not re.fullmatch(r"[A-Z]{4}-[0-9a-z]+", g["id"]):
                print(f"skipped a game with an odd id: {g['id']!r}", file=sys.stderr)
                continue
            path = RAW / f"{g['id']}.json"
            if not path.exists():
                doc = get(f"/api/games/{g['id']}")
                path.write_text(json.dumps(doc, ensure_ascii=False) + "\n", encoding="utf-8")
                saved += 1
    except (urllib.error.URLError, TimeoutError) as e:
        print(f"error: {env['SKERRY_URL']}: {e}", file=sys.stderr)
        return 1
    print(f"{saved} saved, {len(games)} finished games on the server")
    return 0


if __name__ == "__main__":
    sys.exit(main())
