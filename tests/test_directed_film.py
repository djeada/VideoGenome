"""Directed films, story arcs and the slideshow critique.

The browser tests check mechanics (cue times, layouts that load, repeatable
frames). They say nothing about whether a film is well directed.
"""
from __future__ import annotations

import contextlib
import importlib.util
import io
import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from jsonschema import Draft202012Validator

from videogenome import arcs, critique, film
from videogenome.__main__ import main
from videogenome.compiler import ProductionError, find_template, read_json
from videogenome.procedural import catalog

ROOT = Path(__file__).resolve().parents[1]
HAS_FFMPEG = bool(shutil.which("ffmpeg"))
HAS_BROWSER = bool(importlib.util.find_spec("playwright"))
TEMPLATES = ("social.directed-promo", "educational.directed-explainer", "social.myth-buster")
SIZES = ((1280, 720), (720, 1280), (900, 900))

# One of every staging, so a single page load exercises the whole engine.
EVERY_SHOT = [
    {"kind": "statement", "seconds": 4, "text": "Plan a small garden", "emphasis": "small"},
    {"kind": "question", "seconds": 4, "text": "Where does the light fall?"},
    {"kind": "object", "seconds": 4, "object": "leaf", "text": "Easy herbs", "detail": "Start with two or three"},
    {"kind": "number", "seconds": 4, "value": 24, "text": "seedlings potted", "detail": "Invented sample"},
    {"kind": "versus", "seconds": 4, "left_tag": "Before", "left": "Bare soil", "right_tag": "After", "right": "Green beds"},
    {"kind": "journey", "seconds": 7, "items": [{"label": "Look", "detail": "Watch the light"},
                                                {"label": "Sketch", "detail": "Draw the beds"},
                                                {"label": "Plant", "detail": "Begin small"}]},
    {"kind": "stack", "seconds": 5, "text": "You need", "items": [{"label": "Soil"}, {"label": "Water"}, {"label": "Time"}]},
    {"kind": "correction", "seconds": 5, "left_tag": "Myth", "left": "Herbs need a garden", "right_tag": "Fact",
     "right": "A sill will do"},
    {"kind": "signoff", "seconds": 4, "text": "Small Garden", "detail": "Invented sample"},
]
DURATION = float(sum(shot["seconds"] for shot in EVERY_SHOT))


def load(items: list[dict]) -> list[str | None]:
    from videogenome.layout_check import run_checks
    recipe = catalog.get("scene.directed-film")
    libraries = {name: str(Path(path).resolve())
                 for name, path in zip(recipe.data["libraries"], recipe.libraries())}
    return run_checks([{"entry": str(recipe.entry), "root": str(recipe.root), "allow": [str(recipe.directory)],
                        "lib": libraries, "spec": spec} for spec in items])


def spec(params: dict, size=(1280, 720), seconds=DURATION, preset="cinematic-dark") -> dict:
    recipe = catalog.get("scene.directed-film")
    return {"mode": "clock", "width": size[0], "height": size[1], "duration_seconds": seconds, "fps": 4, "seed": 3,
            "params": recipe.resolve(preset, params)}


class CueTests(unittest.TestCase):
    def test_shots_share_the_whole_running_time(self) -> None:
        plan = film.plan(EVERY_SHOT, 30)
        self.assertEqual(plan[0][0], 0)
        self.assertAlmostEqual(plan[-1][1], 30)
        self.assertTrue(all(a[1] == b[0] for a, b in zip(plan, plan[1:])))

    def test_template_sounds_land_on_the_shot_list(self) -> None:
        for name in TEMPLATES:
            blueprint = read_json(find_template(name))
            fps = blueprint["output"]["fps"]
            seconds = blueprint["scenes"][0]["duration_frames"] / fps
            shots = blueprint["inputs"]["scene"]["produce"]["request"]["params"]["shots"]
            times = [cue["at"] for cue in film.cues(shots, seconds)]
            tracks = [t for t in blueprint["timeline"]["audio_tracks"] if t["id"] not in ("music_bed", "name_lands")]
            self.assertGreaterEqual(len(tracks), len(shots) - 1)
            for track in tracks:
                with self.subTest(template=name, track=track["id"]):
                    # A sound may lead its moment (a riser swells into it) but must still be heard when it comes.
                    start = track["start_frame"] / fps
                    end = start + track["duration_frames"] / fps
                    self.assertTrue(any(start - 0.05 <= at <= end + 0.05 for at in times), (start, end, times))

    @unittest.skipUnless(HAS_BROWSER, "playwright required")
    def test_the_browser_and_python_agree_on_every_cue(self) -> None:
        from videogenome.layout_check import run_checks
        expected = {str(d): film.cues(EVERY_SHOT, d) for d in (30.0, DURATION, 60.0)}
        page = f"""<!doctype html><body><script type="module">
import {{ cues }} from "/_lib/vg-film/film.js";
const shots = {json.dumps(EVERY_SHOT)}, expected = {json.dumps(expected)};
for (const [seconds, want] of Object.entries(expected)) {{
  const got = cues(shots, Number(seconds));
  if (got.length !== want.length) throw new Error(`${{got.length}} cues, not ${{want.length}}`);
  got.forEach((cue, i) => {{
    if (cue.what !== want[i].what || cue.shot !== want[i].shot || Math.abs(cue.at - want[i].at) > 0.0015)
      throw new Error(`${{seconds}}s cue ${{i}}: ${{JSON.stringify(cue)}} is not ${{JSON.stringify(want[i])}}`);
  }});
}}
</script></body>"""
        with tempfile.TemporaryDirectory() as directory:
            entry = Path(directory) / "index.html"
            entry.write_text(page, encoding="utf-8")
            error, = run_checks([{"entry": str(entry), "root": directory, "allow": [directory],
                                  "lib": {k: str(v) for k, v in catalog.bundled_libraries().items()},
                                  "spec": {"mode": "clock", "width": 320, "height": 180, "duration_seconds": 0.5,
                                           "fps": 4, "seed": 1, "params": {}}}])
        self.assertIsNone(error)


@unittest.skipUnless(HAS_BROWSER, "playwright required")
class StagingTests(unittest.TestCase):
    def test_every_staging_draws_in_every_look_and_shape(self) -> None:
        looks = catalog.get("scene.directed-film").data["params"]["properties"]["look"]["enum"]
        cases = [(look, size) for look in looks for size in SIZES]
        errors = load([spec({"look": look, "shots": EVERY_SHOT}, size) for look, size in cases])
        for case, error in zip(cases, errors):
            with self.subTest(case=case):
                self.assertIsNone(error)

    def test_copy_that_cannot_fit_is_refused(self) -> None:
        limit = catalog.get("scene.directed-film").data["params"]["properties"]["shots"]["items"]["properties"]["text"]["maxLength"]
        shots = [{"kind": "statement", "seconds": 4, "text": "W" * limit}, EVERY_SHOT[-1]]   # one word: nowhere to break it
        error, = load([spec({"shots": shots}, (720, 1280), 4)])
        self.assertIsNotNone(error)

    @unittest.skipUnless(HAS_FFMPEG, "FFmpeg required")
    def test_frames_repeat_exactly(self) -> None:
        from videogenome.providers.procedural import ProceduralProvider
        shots = []
        for _ in range(2):
            with tempfile.TemporaryDirectory() as directory:
                result = ProceduralProvider("procedural", {}).generate("procedural", {
                    "recipe": "scene.directed-film", "preset": "retro-analog", "media": "image", "width": 480,
                    "height": 270, "fps": 24, "duration_seconds": DURATION, "still_seconds": 21.0, "seed": 5,
                    "params": {"shots": EVERY_SHOT}}, Path(directory))
                shots.append(Path(result.path).read_bytes())
        self.assertEqual(shots[0], shots[1])


class ArcTests(unittest.TestCase):
    def test_the_library_is_complete_and_names_real_templates(self) -> None:
        self.assertEqual(len(arcs.discover()), 14)
        self.assertEqual({k: v for k, v in arcs.library_errors().items() if v}, {})

    def test_an_arc_is_found_by_its_short_name(self) -> None:
        self.assertEqual(arcs.get("PAS")["id"], "problem-agitate-solve")
        with self.assertRaisesRegex(ProductionError, "Unknown story arc"):
            arcs.get("nonsense")

    def test_every_skeleton_is_a_valid_shot_list_without_slideshow_habits(self) -> None:
        schema = catalog.get("scene.directed-film").data["params"]["properties"]["shots"]
        validator = Draft202012Validator(schema)
        for name in arcs.discover():
            with self.subTest(arc=name):
                shots = arcs.skeleton(name, 45)
                self.assertEqual([e.message for e in validator.iter_errors(shots)], [])
                self.assertEqual(critique.plan_findings(shots), [])

    def test_a_beat_longer_than_one_shot_is_told_in_several(self) -> None:
        shots = arcs.skeleton("dated-timeline", 45)
        self.assertGreater(len(shots), len(arcs.get("dated-timeline")["beats"]))
        self.assertAlmostEqual(sum(shot["seconds"] for shot in shots), 45, delta=0.1)

    def test_an_arc_that_cannot_be_told_in_time_says_so(self) -> None:
        with self.assertRaises(ProductionError):
            arcs.skeleton("there-and-back", 8)


class PlanCritiqueTests(unittest.TestCase):
    def test_a_run_of_cards_is_noticed(self) -> None:
        cards = [{"kind": "statement", "seconds": 3, "text": "One", "transition": "sweep"}] * 5
        self.assertEqual([f["id"] for f in critique.plan_findings(cards)], ["same_staging", "same_transition"])

    def test_the_sample_film_is_clean(self) -> None:
        self.assertEqual(critique.plan_findings(EVERY_SHOT), [])

    def test_an_early_signoff_is_noticed(self) -> None:
        shots = [EVERY_SHOT[0], EVERY_SHOT[-1], EVERY_SHOT[1], EVERY_SHOT[2]]
        self.assertEqual([f["id"] for f in critique.plan_findings(shots)], ["early_signoff"])


@unittest.skipUnless(HAS_FFMPEG, "FFmpeg required")
class PictureCritiqueTests(unittest.TestCase):
    def video(self, source: str, seconds: int = 12) -> Path:
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        path = Path(directory.name) / "clip.mp4"
        subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", source, "-t", str(seconds),
                        "-pix_fmt", "yuv420p", str(path)], check=True)
        return path

    def test_one_small_frozen_card_has_every_habit(self) -> None:
        report = critique.critique(self.video("color=c=black:s=640x360:r=10,drawbox=x=300:y=160:w=40:h=40:c=white:t=fill"))
        self.assertEqual({f["id"] for f in report["findings"]}, {"empty_frame", "dead_hold", "one_take", "same_layout"})
        self.assertEqual(report["metrics"]["recompositions"], 0)

    def test_cuts_between_different_pictures_are_counted(self) -> None:
        one = "color=c=black:s=640x360:r=10:d=4,drawbox=x=0:y=0:w=300:h=360:c=white:t=fill"
        two = "color=c=white:s=640x360:r=10:d=4,drawbox=x=0:y=0:w=360:h=250:c=black:t=fill"
        three = "color=c=black:s=640x360:r=10:d=4,drawbox=x=60:y=30:w=280:h=200:c=white:t=fill"
        path = self.video(f"{one}[a];{two}[b];{three}[c];[a][b][c]concat=n=3")
        report = critique.critique(path)
        self.assertEqual(report["metrics"]["recompositions"], 2)
        self.assertNotIn("one_take", {f["id"] for f in report["findings"]})

    def test_a_pattern_behind_the_subject_does_not_hide_a_new_layout(self) -> None:
        # A faint grid everywhere, a strong block that changes corner.
        grid = "drawgrid=w=40:h=40:t=2:c=0x303030"
        places = [(0, 0), (420, 0), (0, 200), (420, 200)]
        parts = [f"color=c=black:s=640x360:r=10:d=3,{grid},drawbox=x={x}:y={y}:w=220:h=160:c=white:t=fill"
                 for x, y in places]
        graph = ";".join(f"{part}[p{i}]" for i, part in enumerate(parts))
        path = self.video(graph + ";" + "".join(f"[p{i}]" for i in range(4)) + "concat=n=4")
        self.assertGreater(critique.measure(path)["metrics"]["layout_variety"], 0.45)

    def test_a_file_without_a_picture_is_refused(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "not-a-video.mp4"
            path.write_bytes(b"no")
            with self.assertRaises(ProductionError):
                critique.measure(path)


class CommandTests(unittest.TestCase):
    def run_cli(self, *arguments: str) -> str:
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            self.assertEqual(main(list(arguments)), 0)
        return output.getvalue()

    def test_an_arc_prints_a_film_that_the_recipe_accepts(self) -> None:
        film_params = json.loads(self.run_cli("arcs", "bab", "--film", "20"))
        params = catalog.get("scene.directed-film").resolve("luxury-dark", film_params)
        self.assertEqual(params["shots"], film_params["shots"])
        self.assertIn("myth-and-fact", self.run_cli("arcs"))

    @unittest.skipUnless(HAS_FFMPEG, "FFmpeg required")
    def test_critique_reports_evidence_and_a_caveat(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "flat.mp4"
            subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=320x180:r=10", "-t", "3",
                            "-pix_fmt", "yuv420p", str(path)], check=True)
            report = json.loads(self.run_cli("critique", str(path), "--json"))
        self.assertEqual(set(report["metrics"]), critique.METRICS)
        self.assertIn("not a judgement", report["caveat"])


class DirectionMapTests(unittest.TestCase):
    def test_every_name_resolves_and_the_page_is_current(self) -> None:
        from tools import direction_map
        self.assertEqual(direction_map.PAGE.read_text(encoding="utf-8"), direction_map.build(),
                         "docs/direction-map.md is stale: run python -m tools.direction_map")


class TemplateTests(unittest.TestCase):
    def test_the_film_templates_offer_every_look(self) -> None:
        looks = catalog.get("scene.directed-film").data["params"]["properties"]["look"]["enum"]
        for name in TEMPLATES:
            blueprint = read_json(find_template(name))
            with self.subTest(template=name):
                self.assertEqual(sorted(blueprint["inputs"]["look"]["enum"]), sorted(looks))


if __name__ == "__main__":
    unittest.main()
