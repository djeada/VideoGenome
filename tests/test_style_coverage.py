"""Acceptance checks for the style-family issues #12 to #16, kept as tests so they stay true."""
from __future__ import annotations

import glob
import json
import unittest
from pathlib import Path

from tools import style_coverage as page
from videogenome import genomes, styles
from videogenome.procedural import catalog

ROOT = Path(__file__).resolve().parents[1]


def load() -> list[dict]:
    return json.loads(page.DATA.read_text(encoding="utf-8"))


def starter_templates() -> set[str]:
    """Templates behind every starter look and every named class of the five issues."""
    style_rows = {row["id"]: row for row in styles.library()}
    genome_rows = {row["id"]: row for row in genomes.library()}
    found: set[str] = set()
    for issue in load():
        for group in issue["groups"]:
            for row in group["rows"]:
                if row["kind"] == "style" and group["group"].startswith("Starter"):
                    found |= {t["id"] for t in style_rows[row["id"]]["templates"]}
                elif row["kind"] == "genome" and group["group"].startswith("Class") and genome_rows[row["id"]]["level"] == "template":
                    found |= set(genome_rows[row["id"]]["templates"])
    return found


class StyleCoverageTests(unittest.TestCase):
    def test_every_issue_is_present_and_every_id_resolves(self) -> None:
        self.assertEqual([issue["issue"] for issue in load()], [12, 13, 14, 15, 16])
        page.build()  # exits with the list of unknown ids if any style, genome or recipe is missing

    def test_the_page_is_current(self) -> None:
        self.assertEqual(page.PAGE.read_text(encoding="utf-8"), page.build(),
                         "docs/style-coverage.md is stale: run python -m tools.style_coverage")

    def test_every_starter_look_renders_from_a_template(self) -> None:
        rows = {row["id"]: row for row in styles.library()}
        for issue in load():
            for group in issue["groups"]:
                if group["group"].startswith("Starter"):
                    for row in group["rows"]:
                        with self.subTest(issue=issue["issue"], style=row["id"]):
                            self.assertEqual(rows[row["id"]]["level"], "template")
                            self.assertTrue({"9:16", "16:9", "1:1"} & set(rows[row["id"]]["formats"]))

    def test_an_unrendered_look_is_described_with_a_real_fallback(self) -> None:
        rows = {row["id"]: row for row in styles.library()}
        for issue in load():
            for group in issue["groups"]:
                for row in group["rows"]:
                    if row["kind"] == "style" and rows[row["id"]]["level"] == "prompt":
                        with self.subTest(style=row["id"]):
                            self.assertTrue(rows[row["id"]]["limits"])
                            self.assertTrue(any(rows[f]["level"] != "prompt" for f in rows[row["id"]]["fallbacks"]))

    def test_recipes_behind_the_looks_have_three_presets(self) -> None:
        recipes = catalog.discover()
        rows = {row["id"]: row for row in styles.library()}
        for issue in load():
            for group in issue["groups"]:
                for row in group["rows"]:
                    if row["kind"] == "style" and rows[row["id"]]["level"] != "prompt":
                        for impl in rows[row["id"]]["implementations"]:
                            with self.subTest(recipe=impl["recipe"]):
                                self.assertGreaterEqual(len(recipes[impl["recipe"]].data["presets"]), 3)

    def test_starter_templates_ship_copy_examples_a_sample_job_and_a_missing_facts_brief(self) -> None:
        jobs = {json.loads(Path(f).read_text(encoding="utf-8")).get("template") for f in glob.glob(str(ROOT / "examples/*/job*.json"))}
        incomplete = set()
        for f in glob.glob(str(ROOT / "examples/briefs/*.json")):
            for brief in json.loads(Path(f).read_text(encoding="utf-8"))["briefs"]:
                if brief.get("expect") == "incomplete":
                    incomplete.add(brief["template"])
        blueprints = {}
        for f in glob.glob(str(ROOT / "templates/**/blueprint.json"), recursive=True):
            data = json.loads(Path(f).read_text(encoding="utf-8"))
            blueprints[data["id"]] = data
        templates = starter_templates()
        self.assertGreaterEqual(len(templates), 12)
        for template in sorted(templates):
            with self.subTest(template=template):
                self.assertTrue(blueprints[template].get("copy_examples"), "no copy examples")
                self.assertIn(template, jobs, "no sample job")
                self.assertIn(template, incomplete, "no bench brief that lacks facts")


if __name__ == "__main__":
    unittest.main()
