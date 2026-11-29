"""Tests for the Catan Wrapped step in scripts/build.py (add_wrapped), in a temporary folder.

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

PREFIX = "window.CATAN_WRAPPED = "


def run(files):
    """add_wrapped over a data folder holding `files` ({name: object} under data/wrapped/), as a dict."""
    with tempfile.TemporaryDirectory() as d:
        data, out = Path(d) / "data", Path(d) / "dist"
        (out / "data").mkdir(parents=True)
        if files is not None:
            (data / "wrapped").mkdir(parents=True)
            for name, obj in files.items():
                (data / "wrapped" / name).write_text(json.dumps(obj), encoding="utf-8")
        years = build.add_wrapped(data, out)
        text = (out / "data" / "wrapped.js").read_text(encoding="utf-8")
    assert text.startswith(PREFIX) and text.endswith(";\n"), text[:40]
    return years, json.loads(text[len(PREFIX):-2])


class AddWrapped(unittest.TestCase):
    def test_every_year_by_its_file_name(self):
        years, got = run({"2025.json": {"order": ["jd"]}, "2026.json": {"order": []}})
        self.assertEqual(years, ["2025", "2026"])
        self.assertEqual(got, {"2025": {"order": ["jd"]}, "2026": {"order": []}})

    def test_no_wrapped_folder_writes_an_empty_set(self):
        self.assertEqual(run(None), ([], {}))

    def test_keeps_text_as_written(self):
        _, got = run({"2025.json": {"line": "“Quoted”, 1 VP short · again"}})
        self.assertEqual(got["2025"]["line"], "“Quoted”, 1 VP short · again")


if __name__ == "__main__":
    unittest.main()
