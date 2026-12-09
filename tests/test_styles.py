"""The style registry: every named look resolves honestly, and never substitutes."""
from __future__ import annotations

import contextlib
import io
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from videogenome import styles
from videogenome.__main__ import main
from videogenome.compiler import ProductionError, find_template, read_json
from videogenome.mcp_server import Server
from videogenome.procedural import catalog
from videogenome.profile import Profile
from videogenome.service import Service, Workspace
from videogenome.style_gallery import SIZES, content, still_request

# The labels issue #11 asked for, as a person would type them.
STARTER_LABELS = [
    "Dark Pixel Grunge", "Stick Figure Story", "Paper Cut-out Puppet", "HD Pixel Sprite 3D", "Cardboard Diorama",
    "Minimal Counter Story", "Hand Puppet Theatre", "Whiteboard Explainer", "Pixel Art", "Limited Animation",
    "Low-Poly Neon 3D", "Woodcut Print", "Sketchnote", "Colored Shadow Puppetry", "Stop-Motion Clay", "Silent Film",
    "Paper Craft",
]


# The neighbouring styles issues #12 and #13 list, split by what exists for them.
NEIGHBOURS_THAT_RENDER = [
    "anime-style cel shading", "comic panels", "manga-style screentone", "vector cartoon", "rubber hose", "line art",
    "game cutscene", "collage", "scrapbook", "felt and fabric", "embroidery", "origami", "pop-up book",
    "sand animation", "silhouette theatre",
]
NEIGHBOURS_DESCRIBED_ONLY = [
    "hand-drawn cel animation", "rotoscope", "isometric pixel world", "toy brick miniature", "object animation",
    "tilt shift", "cut-paper infographic",
]


# The neighbouring styles issue #14 lists, as a person would type them.
DRAWN_AND_MOTION_THAT_RENDER = [
    "chalkboard", "notebook", "blueprint", "technical drawing", "animated map", "motion comic", "kinetic typography",
    "editorial typography", "Swiss/grid design", "minimalist geometric graphics", "data visualization",
    "UI microinteractions", "icon-based explainer", "diagram-driven storytelling",
]
DRAWN_AND_MOTION_DESCRIBED_ONLY = ["infographic", "collage motion", "dashboard", "split screen"]


class StyleRegistryTests(unittest.TestCase):
    def test_every_drawn_and_motion_design_label_resolves_honestly(self) -> None:
        for label in DRAWN_AND_MOTION_THAT_RENDER:
            with self.subTest(label=label):
                row = styles.detail(label)
                self.assertEqual(row["level"], "template")
                # One chart template is 16:9 and 9:16 only; everything else delivers all three shapes.
                expected = ["16:9", "9:16"] if row["id"] == "animated-chart" else ["16:9", "1:1", "9:16"]
                self.assertEqual(row["formats"], expected)
        for label in DRAWN_AND_MOTION_DESCRIBED_ONLY:
            with self.subTest(label=label):
                row = styles.detail(label)
                self.assertEqual((row["level"], row["implementations"]), ("prompt", []))
                self.assertTrue(all(styles.detail(name)["level"] == "template" for name in row["fallbacks"]))

    def test_one_look_spans_two_narratives(self) -> None:
        # A style is not a template: whiteboard draws an explainer and a set of numbers.
        row = styles.detail("Whiteboard Explainer")
        self.assertEqual({t["id"]: t["inputs"] for t in row["templates"]},
                         {"educational.sketch-explainer": {"look": "whiteboard"},
                          "commercial.stat-highlights": {"look": "whiteboard"}})
        self.assertEqual(styles.resolve("whiteboard", "commercial.stat-highlights")["inputs"], {"look": "whiteboard"})

    def test_every_neighbouring_label_resolves_honestly(self) -> None:
        names = {"anime-style cel shading": "anime-cel", "manga-style screentone": "manga-screentone",
                 "vector cartoon": "flat-vector-cartoon"}
        for label in NEIGHBOURS_THAT_RENDER:
            with self.subTest(label=label):
                row = styles.detail(names.get(label, label))
                self.assertEqual((row["level"], row["formats"]), ("template", ["16:9", "1:1", "9:16"]))
        for label in NEIGHBOURS_DESCRIBED_ONLY:
            with self.subTest(label=label):
                row = styles.detail(label)
                self.assertEqual((row["level"], row["implementations"]), ("prompt", []))
                self.assertTrue(any(styles.detail(name)["level"] == "template" for name in row["fallbacks"]))

    def test_every_starter_label_fills_a_template(self) -> None:
        for label in STARTER_LABELS:
            with self.subTest(label=label):
                row = styles.detail(label)
                self.assertEqual(row["level"], "template")
                self.assertEqual(row["formats"], ["16:9", "1:1", "9:16"])

    def test_implementations_and_fallbacks_exist(self) -> None:
        self.assertEqual({k: v for k, v in styles.library_errors().items() if v}, {})

    def test_selected_inputs_are_choices_the_template_offers(self) -> None:
        for row in styles.library():
            for template in row["templates"]:
                blueprint = read_json(find_template(template["id"], []))
                for name, value in template["inputs"].items():
                    with self.subTest(style=row["id"], template=template["id"]):
                        self.assertIn(value, blueprint["inputs"][name]["enum"])

    def test_names_ignore_case_and_punctuation(self) -> None:
        for name in ("low poly neon 3d", "LOW-POLY NEON 3D", "neon low poly"):
            self.assertEqual(styles.get(name).id, "low-poly-neon-3d")
        with self.assertRaisesRegex(ProductionError, "Unknown style"):
            styles.get("vaporwave")

    def test_a_described_only_style_is_refused_with_alternatives(self) -> None:
        row = styles.detail("photographed-stop-motion")
        self.assertEqual((row["level"], row["templates"], row["production"]), ("prompt", [], "physical"))
        with self.assertRaisesRegex(ProductionError, "prompt-only.*stop-motion-clay"):
            styles.resolve("photographed-stop-motion")
        self.assertIn("No code renders this style yet", styles.prompt(row))

    def test_an_incompatible_template_or_input_is_refused(self) -> None:
        with self.assertRaisesRegex(ProductionError, "cannot render style 'pixel-art'"):
            styles.resolve("Pixel Art", "social.puppet-story")
        self.assertEqual(styles.pin({"title": "x"}, {"look": "pixel"}), {"title": "x", "look": "pixel"})
        with self.assertRaisesRegex(ProductionError, "style needs 'pixel'"):
            styles.pin({"look": "limited"}, {"look": "pixel"})

    def test_search_filters_by_words_narrative_delivery_and_cost(self) -> None:
        self.assertIn("paper-craft", {r["id"] for r in styles.library(query="pop-up book")})
        self.assertEqual({r["id"] for r in styles.library(narrative="data", level="template")},
                         {"minimal-counter-story", "whiteboard-explainer", "chalkboard", "swiss-grid", "editorial-typography",
                          "animated-chart"})
        self.assertEqual({r["id"] for r in styles.library(narrative="data", level="prompt")},
                         {"cut-paper-infographic", "animated-infographic", "live-dashboard", "split-screen-comparison",
                          "instrument-panel", "thermal-camera", "scientific-visualization"})
        self.assertEqual([r["id"] for r in styles.library(narrative="journey")], ["animated-route-map"])
        self.assertTrue(all("9:16" in r["formats"] for r in styles.library(aspect="9:16")))
        cheap = styles.library(max_cost=2)
        self.assertTrue(cheap and all(r["seconds_per_output_second"] <= 2 for r in cheap))

    def test_every_claude_drawing_name_is_mapped_and_the_page_is_current(self) -> None:
        from tools import claude_drawing_map as page
        mapping = json.loads(page.DATA.read_text(encoding="utf-8"))
        names = [entry["upstream"] for group in mapping for entry in group["styles"]]
        self.assertEqual(len(names), 83)
        self.assertEqual(len(set(names)), 83)
        self.assertEqual([len(group["styles"]) for group in mapping], [9, 8, 12, 12, 8, 10, 12, 12])
        known = {style["id"] for style in styles.library()}
        self.assertEqual({entry["style"] for group in mapping for entry in group["styles"]} - known, set())
        self.assertEqual(page.PAGE.read_text(encoding="utf-8"), page.build(),
                         "docs/claude-drawing-map.md is stale: run python -m tools.claude_drawing_map")

    def test_two_files_cannot_claim_one_name(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            clone = dict(styles.get("pixel-art").data, id="my-pixels", title="Pixel Art", aliases=[])
            (Path(directory) / "my-pixels.json").write_text(json.dumps(clone), encoding="utf-8")
            with mock.patch.dict(os.environ, {styles.STYLE_PATH_ENV: directory}), \
                    self.assertRaisesRegex(ProductionError, "is claimed by"):
                styles.discover()

    def test_physical_techniques_cannot_claim_code(self) -> None:
        data = dict(styles.get("photographed-stop-motion").data,
                    implementations=[{"recipe": "scene.puppet-story", "preset": "stop-motion-clay"}])
        self.assertTrue(any("physical" in e for e in styles.schema_errors(data, Path("photographed-stop-motion.json"))))

    def test_gallery_copy_is_valid_for_every_implemented_style(self) -> None:
        shared, recipes = content(), catalog.discover()
        for row in styles.library():
            for impl in row["implementations"]:
                for aspect in SIZES:
                    with self.subTest(style=row["id"], aspect=aspect):
                        contract, request = still_request(shared, impl, aspect)
                        self.assertIn(contract, row["narratives"])
                        recipes[impl["recipe"]].resolve(request["preset"], request["params"])

    def test_cli_lists_styles_and_pins_the_named_one(self) -> None:
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            self.assertEqual(main(["styles", "--search", "woodcut", "--json"]), 0)
        self.assertEqual([r["id"] for r in json.loads(out.getvalue())], ["woodcut-print"])
        errors = io.StringIO()
        with tempfile.TemporaryDirectory() as directory, contextlib.redirect_stderr(errors):
            code = main(["fill", "social.puppet-story", "--style", "Pixel Art", "--brief", "x",
                         "--pipeline", "procedural-writer", "-o", str(Path(directory) / "job.json")])
        self.assertNotEqual(code, 0)
        self.assertIn("social.character-story", errors.getvalue())

    def test_agents_can_find_a_style_over_mcp(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            server = Server(Service(Profile.load("procedural"), Workspace(Path(directory))), out=io.StringIO())
            result = server.call("style", {"name": "Sketchnote"})
            self.assertFalse(result["isError"])
            row = json.loads(result["content"][0]["text"])
            self.assertEqual(row["templates"][0]["inputs"], {"look": "sketchnote"})
            rows = json.loads(server.call("styles", {"narrative": "history"})["content"][0]["text"])
            # Renderable styles come first; the historic media that are only described follow.
            self.assertEqual([r["id"] for r in rows if r["level"] != "prompt"], ["woodcut-print"])
            self.assertIn("archival-documentary", [r["id"] for r in rows])
            self.assertTrue(all(r["level"] == "prompt" for r in rows if r["id"] in ("delft-tiles", "cave-painting")))
            self.assertTrue(server.call("style", {"name": "nope"})["isError"])


if __name__ == "__main__":
    unittest.main()
