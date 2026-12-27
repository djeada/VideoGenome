"""Behaviour of the code behind the styles, measured in the browser that renders it.

These check mechanics (joints, pixel grid, held poses, count endpoints, copy
limits, repeatability). They say nothing about whether a style looks good.
"""
from __future__ import annotations

import contextlib
import importlib.util
import re
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from tests.sharing import share, splits
from videogenome.compiler import find_template, read_json
from videogenome.procedural import catalog
from videogenome.style_gallery import content, still_request

HAS_FFMPEG = bool(shutil.which("ffmpeg"))
HAS_BROWSER = bool(importlib.util.find_spec("playwright"))

STYLE_TEMPLATES = [
    "social.character-story", "social.puppet-story", "social.diorama-story", "educational.sketch-explainer",
    "educational.woodcut-history", "educational.paper-popup", "educational.lowpoly-world", "social.motion-comic",
]

CONTINUITY_PAGE = """<!doctype html><body><script type="module">
import { timeline, scene, PROBLEMS } from "/_lib/vg-story/rig.js";
for (const D of [12, 18, 30]) for (const problem of PROBLEMS) {
  const tl = timeline(D); let previous = null;
  for (let i = 0; i <= D * 60; i++) {
    const { joints, parts, state } = scene(tl, i / 60, { problem, goal: "sprout", cadence: 0 });
    const order = ["armL-1", "torso", "head", "armR-1"].map((id) => parts.findIndex((p) => p.id === id));
    if (order.some((at, k) => at < 0 || (k && at <= order[k - 1]))) throw new Error(`body layers out of order: ${order}`);
    const front = parts.map((p) => p.g).lastIndexOf("body");
    if (state.held > 0 && !parts.slice(front + 1).some((p) => p.g === "prop")) throw new Error("the held prize is hidden");
    for (const [name, at] of Object.entries(joints)) {
      if (!previous || !Array.isArray(at)) continue;
      const step = Math.hypot(at[0] - previous[name][0], at[1] - previous[name][1]);
      if (!(step <= 0.16)) throw new Error(`${name} jumps ${step} at ${i / 60}s of ${D}s (${problem})`);
    }
    previous = joints;
  }
}
</script></body>"""


@contextlib.contextmanager
def open_style(recipe_id: str, preset: str, size=(1280, 720), duration=None, params=None):
    """A recipe loaded exactly as the renderer loads it, on its virtual clock."""
    from playwright.sync_api import sync_playwright
    from videogenome.procedural.browser import _launch, _open_page
    from videogenome.providers.procedural import recipe_spec
    recipe = catalog.get(recipe_id)
    _, request = still_request(content(), {"recipe": recipe_id, "preset": preset}, "16x9")
    request |= {"width": size[0], "height": size[1], "media": "video"}
    if duration:
        request["duration_seconds"] = duration
    request["params"] = {**request["params"], **(params or {})}
    spec = recipe_spec(recipe, request, "video", preset, request["params"])
    libraries = {name: Path(path).resolve()
                 for name, path in zip(recipe.data.get("libraries", []), recipe.libraries())}
    with sync_playwright() as playwright:
        browser = _launch(playwright)
        try:
            _, page, errors = _open_page(browser, spec, Path(recipe.entry).resolve(), Path(recipe.root).resolve(),
                                         [Path(recipe.directory).resolve()], libraries)
            advance(page, 0)   # like the renderer: the first frame is time zero
            yield page
            assert not errors, errors
        finally:
            browser.close()


def advance(page, seconds: float) -> None:
    page.evaluate("ms => window.__vgAdvance(ms)", seconds * 1000)


def _contrast(first: str, second: str) -> float:
    def luminance(colour: str) -> float:
        channels = (int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5))
        r, g, b = (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels)
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
    high, low = sorted((luminance(first), luminance(second)), reverse=True)
    return (high + 0.05) / (low + 0.05)


def worst_copy(length: int) -> str:
    return ("Wmwm " * 40)[:length].rstrip()


@unittest.skipUnless(HAS_FFMPEG and HAS_BROWSER, "FFmpeg and playwright required")
class StyleSceneTests(unittest.TestCase):
    def test_story_rig_keeps_joints_continuous_and_layers_in_order(self) -> None:
        from videogenome.layout_check import run_checks
        with tempfile.TemporaryDirectory() as directory:
            page = Path(directory) / "index.html"
            page.write_text(CONTINUITY_PAGE, encoding="utf-8")
            libraries = catalog.bundled_libraries()
            error, = run_checks([{"entry": str(page), "root": directory, "allow": [directory],
                                  "lib": {k: str(v) for k, v in libraries.items()},
                                  "spec": {"mode": "clock", "width": 320, "height": 180, "duration_seconds": 0.5,
                                           "fps": 4, "seed": 1, "params": {}}}])
        self.assertIsNone(error)

    def test_shadow_puppet_colours_stand_out_from_the_lit_screen(self) -> None:
        recipe = catalog.get("scene.puppet-story")
        screen = re.search(r'const SCREEN = "(#[0-9a-f]{6})"', Path(recipe.entry).read_text(encoding="utf-8"))[1]
        _, _, shirt, trousers, ink = recipe.resolve("shadow-puppet", {})["palette"]
        for colour in (shirt, trousers, ink):   # palette ratio only; translucency can soften the drawn puppet
            with self.subTest(colour=colour):
                self.assertGreaterEqual(_contrast(colour, screen), 3.0)

    def test_pixel_art_stays_on_its_whole_number_grid(self) -> None:
        for preset in ("pixel", "game-cutscene"):
            with self.subTest(preset=preset):
                self._assert_on_grid(preset)

    def _assert_on_grid(self, preset: str) -> None:
        with open_style("scene.character-story", preset, duration=18) as page:
            advance(page, 9.0)
            shot = page.screenshot(type="png")
        raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "image2pipe", "-i", "-", "-f", "rawvideo",
                              "-pix_fmt", "rgb24", "-"], input=shot, capture_output=True, check=True).stdout
        width, height, scale = 1280, 720, 4   # a 320x180 grid
        self.assertEqual(len(raw), width * height * 3)
        mixed = 0
        for y in range(0, height, scale):
            rows = [raw[(y + dy) * width * 3:(y + dy + 1) * width * 3] for dy in range(scale)]
            mixed += sum(row != rows[0] for row in rows[1:])
            mixed += sum(rows[0][x:x + 3 * scale] != rows[0][x:x + 3] * scale
                         for x in range(0, width * 3, 3 * scale))
        self.assertEqual(mixed, 0, "some pixels do not fill their whole grid cell")

    def test_stop_motion_holds_each_pose_regardless_of_frame_rate(self) -> None:
        # Sand re-settles its grains and collage tears its edges, but only when the pose steps.
        for preset in ("stop-motion-clay", "sand-animation", "paper-collage"):
            with self.subTest(preset=preset):
                with open_style("scene.puppet-story", preset, duration=18) as page:
                    cadence = catalog.get("scene.puppet-story").resolve(preset, {})["cadence"]
                    start = int(13.0 * cadence + 1) / cadence   # the first held step after 13 s
                    shots = []
                    for share in (0.05, 0.5, 0.9, 1.1):   # three moments of one pose, then the next
                        advance(page, start + share / cadence)
                        shots.append(page.screenshot(type="png"))
                self.assertTrue(shots[0] == shots[1] == shots[2], "the pose changed within one held step")
                self.assertNotEqual(shots[2], shots[3])

    def test_comic_ends_on_a_page_of_three_panels(self) -> None:
        for preset in ("comic-panels", "manga-screentone"):
            with self.subTest(preset=preset), open_style("scene.character-story", preset, duration=18) as page:
                page.evaluate("""() => { const stroke = CanvasRenderingContext2D.prototype.strokeRect;
                    window.__frames = new Set();
                    CanvasRenderingContext2D.prototype.strokeRect = function (...box) {
                      window.__frames.add(box.map(Math.round).join(",")); return stroke.apply(this, box); }; }""")
                advance(page, 9.0)
                self.assertEqual(page.evaluate("window.__frames.size"), 1, "a beat is one panel")
                advance(page, 16.6)
                page.evaluate("() => window.__frames.clear()")
                advance(page, 17.0)
                self.assertEqual(page.evaluate("window.__frames.size"), 3)

    def test_a_blackout_panel_is_dark_to_its_edges(self) -> None:
        # The page zooms out beyond the frame the stage was drawn for; the dark must follow.
        with open_style("scene.character-story", "comic-panels", size=(1080, 1080), duration=18,
                        params={"problem": "dark"}) as page:
            page.evaluate("""() => { const stroke = CanvasRenderingContext2D.prototype.strokeRect;
                window.__panels = new Map();
                CanvasRenderingContext2D.prototype.strokeRect = function (x, y, w, h) {
                  const m = this.getTransform(), box = [m.e + x * m.a, m.f + y * m.d, w * m.a, h * m.d];
                  window.__panels.set(box.map(Math.round).join(","), [this.canvas, box]);
                  return stroke.call(this, x, y, w, h); }; }""")
            advance(page, 17.0)
            edges = page.evaluate("""() => [...window.__panels.values()].sort((a, b) => a[1][0] - b[1][0])
                .map(([canvas, [x, y, w, h]]) => [0.02, 0.98].map((share) => {
                  const [r, g, b] = canvas.getContext("2d").getImageData(Math.round(x + w * 0.06),
                    Math.round(y + h * share), 1, 1).data;
                  return (r + g + b) / 3; }))""")
        self.assertEqual(len(edges), 3)
        for lit, blackout in zip(edges[0], edges[1]):   # top edge, then bottom edge
            self.assertLess(blackout, lit * 0.6)

    def test_silhouettes_stand_out_from_their_sunset(self) -> None:
        sky, _, _, _, ink = catalog.get("scene.puppet-story").resolve("silhouette-theatre", {})["palette"]
        for behind in (sky, "#ffd584"):   # the sky behind the head and the glow behind the body
            self.assertGreaterEqual(_contrast(ink, behind), 3.0)

    def test_counters_end_on_the_exact_values(self) -> None:
        for preset in ("counter-story", "swiss", "editorial"):
            with self.subTest(preset=preset), open_style("scene.stat-reveal", preset) as page:
                page.evaluate("""() => { const draw = CanvasRenderingContext2D.prototype.fillText;
                    window.__drawn = [];
                    CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
                      window.__drawn.push(String(text)); return draw.call(this, text, ...rest); }; }""")
                advance(page, 10.0)
                page.evaluate("() => { window.__drawn = []; }")
                advance(page, 11.9)
                drawn = page.evaluate("window.__drawn")
                for value in ("24", "3.5", "1,200"):
                    self.assertIn(value, drawn)

    def test_hand_drawn_counts_land_exactly_and_are_wiped_between_beats(self) -> None:
        # Board looks draw strokes, not text; the page lists what is fully written in window.vgText.
        beats = {"values": [860000, 92, 410], "suffixes": ["", "%", ""],
                 "labels": ["meals served", "of donations handed out within a week", "volunteers every month"]}
        for preset in ("whiteboard", "chalkboard"):
            with self.subTest(preset=preset), open_style("scene.stat-reveal", preset, duration=13, params=beats) as page:
                lands = page.evaluate("window.vgBeats.lands")
                starts = page.evaluate("window.vgBeats.starts")
                advance(page, (lands[0] + starts[0]) / 2)
                counting = page.evaluate("window.vgText")
                self.assertNotIn("860,000", counting, "a count still under way is already final")
                advance(page, lands[0] + 0.05)
                self.assertIn("860,000", page.evaluate("window.vgText"))
                advance(page, starts[1] + 0.05)   # the eraser has crossed the board
                self.assertNotIn("860,000", page.evaluate("window.vgText"))
                advance(page, lands[1] + 0.3)   # landed and labelled, before the eraser
                self.assertTrue({"92", "of donations handed out within a week"} <= set(page.evaluate("window.vgText")))
                advance(page, 12.9)
                recap = set(page.evaluate("window.vgText"))
                self.assertTrue({"860,000", "92%", "410", "volunteers every month"} <= recap, recap)

    @splits(6)
    def test_every_style_template_fits_its_longest_copy_in_every_format(self) -> None:
        from videogenome.fill import slot_contracts
        from videogenome.layout_check import layout_issues_many
        cases, names = [], []
        for template_id in STYLE_TEMPLATES:
            blueprint = read_json(find_template(template_id, []))
            contracts = slot_contracts(blueprint)
            copy = {name: worst_copy(c["max_chars"]) for name, c in contracts.items()
                    if "enum" not in c and c.get("max_chars") and c["type"] == "string"}
            for look in blueprint["inputs"]["look"]["enum"]:
                cases.append((blueprint, {**copy, "look": look}, None))
                names.append(f"{template_id} {look}")
        for name, issues in zip(share(names), layout_issues_many(share(cases))):
            with self.subTest(case=name):
                self.assertEqual([i["problem"] for i in issues], [])

    def test_the_counter_looks_fit_the_stat_template_copy(self) -> None:
        # The older stat layout refuses extreme all-wide copy; its own sample and examples must fit these looks.
        from videogenome.compiler import ROOT
        from videogenome.layout_check import layout_issues_many
        blueprint = read_json(find_template("commercial.stat-highlights", []))
        copies = [read_json(ROOT / "examples/stat-highlights/job.json")["inputs"],
                  *(example["inputs"] for example in blueprint.get("copy_examples", []))]
        looks = ("counter-story", "swiss", "editorial", "whiteboard", "chalkboard")
        cases = [(blueprint, {**inputs, "look": look}, None) for look in looks for inputs in copies]
        for (_, inputs, _), issues in zip(cases, layout_issues_many(cases)):
            with self.subTest(look=inputs["look"], title=inputs["title"]):
                self.assertEqual([i["problem"] for i in issues], [])

    def test_hand_drawn_counters_fit_the_longest_copy_in_every_format(self) -> None:
        from videogenome.compiler import ROOT
        from videogenome.fill import slot_contracts
        from videogenome.layout_check import layout_issues_many
        blueprint = read_json(find_template("commercial.stat-highlights", []))
        copy = {name: worst_copy(c["max_chars"]) for name, c in slot_contracts(blueprint).items()
                if "enum" not in c and c.get("max_chars") and c["type"] == "string"}
        base = read_json(ROOT / "examples/stat-highlights/job.json")["inputs"]
        cases = [(blueprint, {**base, **copy, "look": look}, None) for look in ("whiteboard", "chalkboard")]
        for (_, inputs, _), issues in zip(cases, layout_issues_many(cases)):
            with self.subTest(look=inputs["look"]):
                self.assertEqual([i["problem"] for i in issues], [])

    @splits(6)
    def test_style_stills_repeat_exactly(self) -> None:
        from videogenome.providers.procedural import ProceduralProvider
        from videogenome.styles import library
        provider = ProceduralProvider("procedural", {})
        first = {}
        for row in library():
            for impl in row["implementations"]:
                first.setdefault(impl["recipe"], impl)
        self.assertEqual(len(first), 18)
        for impl in share(first.values()):
            _, request = still_request(content(), impl, "16x9")
            request |= {"width": 640, "height": 360, "fps": 6}   # few frames to draw on the way to the still
            with self.subTest(recipe=impl["recipe"]):
                takes = []
                for _ in range(2):
                    with tempfile.TemporaryDirectory() as directory:
                        takes.append(provider.generate("procedural", request, Path(directory)).path.read_bytes())
                self.assertEqual(takes[0], takes[1])

    @splits(6)
    def test_every_story_look_repeats_exactly(self) -> None:
        from videogenome.providers.procedural import ProceduralProvider
        provider = ProceduralProvider("procedural", {})
        looks = [(recipe_id, preset) for recipe_id in ("scene.character-story", "scene.puppet-story",
                                                       "scene.painted-story", "scene.motion-comic")
                 for preset in catalog.get(recipe_id).data["presets"]]
        for recipe_id, preset in share(looks):
            _, request = still_request(content(), {"recipe": recipe_id, "preset": preset}, "16x9")
            request |= {"width": 640, "height": 360, "fps": 6}   # the smallest size the pixel looks fit
            with self.subTest(recipe=recipe_id, preset=preset):
                takes = []
                for _ in range(2):
                    with tempfile.TemporaryDirectory() as directory:
                        takes.append(provider.generate("procedural", request, Path(directory)).path.read_bytes())
                self.assertEqual(takes[0], takes[1])

    def test_gallery_writes_an_offline_page(self) -> None:
        from videogenome.style_gallery import build
        with tempfile.TemporaryDirectory() as directory:
            page = build(Path(directory), names=["woodcut-print", "watercolour-storybook"])
            text = page.read_text(encoding="utf-8")
            self.assertTrue((Path(directory) / "woodcut-print-16x9.jpg").stat().st_size > 10_000)
        self.assertIn("nothing renders this style", text)
        self.assertNotIn("http", text)


if __name__ == "__main__":
    unittest.main()
