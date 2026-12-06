"""The cutaway explainer: recipe and template agree on chapters, copy is refused
rather than overflowed, a missing source is reported, and the bee buzz is exact."""
from __future__ import annotations

import contextlib
import importlib.util
import json
import shutil
import tempfile
import unittest
from pathlib import Path

from videogenome.compiler import ProductionError, compile_job, find_template, read_json
from videogenome.procedural import catalog
from videogenome.resources import DATA_ROOT

HAS_BROWSER = bool(importlib.util.find_spec("playwright")) and shutil.which("ffmpeg") is not None
TEMPLATE = "educational.cutaway-explainer"
JOB = DATA_ROOT / "examples" / "cutaway-explainer" / "job.json"
KEYS = ["hook", "wax", "building", "shape", "inside", "cost", "closing"]


def chapter_frames(fps: int) -> tuple[list[int], int]:
    chapters = catalog.get("scene.cutaway-explainer").data["params"]["properties"]["chapters"]["default"]
    starts = [round(sum(chapters[:i]) * fps) for i in range(len(chapters))]
    return starts, round(sum(chapters) * fps)


@contextlib.contextmanager
def open_page(params=None, duration=58, size=(540, 960)):
    from playwright.sync_api import sync_playwright
    from videogenome.procedural.browser import _launch, _open_page
    from videogenome.providers.procedural import recipe_spec
    recipe = catalog.get("scene.cutaway-explainer")
    request = {"recipe": recipe.id, "media": "video", "width": size[0], "height": size[1], "fps": 30,
               "duration_seconds": duration, "seed": 1, "params": params or {}}
    spec = recipe_spec(recipe, request, "video", "storybook", request["params"])
    libraries = {name: Path(path).resolve() for name, path in zip(recipe.data.get("libraries", []), recipe.libraries())}
    with sync_playwright() as playwright:
        browser = _launch(playwright)
        try:
            _, page, errors = _open_page(browser, spec, Path(recipe.entry).resolve(), Path(recipe.root).resolve(),
                                         [Path(recipe.directory).resolve()], libraries)
            page.evaluate("ms => window.__vgAdvance(ms)", 0)
            yield page, errors
        finally:
            browser.close()


class CutawayTemplateTests(unittest.TestCase):
    def setUp(self) -> None:
        self.blueprint = read_json(find_template(TEMPLATE))
        self.fps = self.blueprint["output"]["fps"]

    def test_the_template_runs_as_long_as_the_recipe_chapters(self) -> None:
        starts, total = chapter_frames(self.fps)
        self.assertEqual(self.blueprint["scenes"][0]["duration_frames"], total)
        self.assertEqual(self.blueprint["timeline"]["audio_tracks"][0]["duration_frames"], total)   # the music bed

    def test_each_narration_starts_in_its_chapter_and_ends_before_the_next(self) -> None:
        starts, total = chapter_frames(self.fps)
        ends = starts[1:] + [total - self.blueprint["timeline"]["fade_out_frames"]]
        tracks = {t["id"]: t for t in self.blueprint["timeline"]["audio_tracks"]}
        for i, key in enumerate(KEYS):
            with self.subTest(chapter=key):
                track = tracks[f"narration_{key}"]
                self.assertEqual(track["input_ref"], f"{key}_voice")
                self.assertGreaterEqual(track["start_frame"], starts[i])
                self.assertLessEqual(track["start_frame"] + track["duration_frames"], ends[i])
        ducked = self.blueprint["timeline"]["ducking"][0]["under"]
        self.assertEqual(sorted(ducked), sorted(f"narration_{k}" for k in KEYS))

    def test_each_spoken_line_is_the_line_on_screen(self) -> None:
        inputs = self.blueprint["inputs"]
        shown = inputs["scene"]["produce"]["request"]["params"]["lines"]
        for i, key in enumerate(KEYS):
            with self.subTest(chapter=key):
                self.assertEqual(inputs[f"{key}_voice"]["produce"]["request"]["text"], "{{" + key + "_line}}")
                self.assertEqual(shown[i], "{{" + key + "_line}}")

    def test_every_audio_slot_uses_speech_music_or_sound(self) -> None:
        for name, slot in self.blueprint["inputs"].items():
            if slot["type"] == "audio":
                with self.subTest(slot=name):
                    self.assertIn(slot["produce"]["capability"], ("speech", "music", "sound"))

    def test_the_sample_job_compiles_and_a_missing_source_is_refused(self) -> None:
        plan = compile_job(JOB, allow_pending=True)
        self.assertEqual((plan["output"]["width"], plan["output"]["height"]), (1080, 1920))
        job = json.loads(JOB.read_text(encoding="utf-8"))
        del job["inputs"]["source"]
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "job.json"
            path.write_text(json.dumps(job), encoding="utf-8")
            with self.assertRaisesRegex(ProductionError, "source"):
                compile_job(path, allow_pending=True)


@unittest.skipUnless(HAS_BROWSER, "FFmpeg and playwright required")
class CutawayPageTests(unittest.TestCase):
    def test_chapter_beats_match_the_template(self) -> None:
        fps = read_json(find_template(TEMPLATE))["output"]["fps"]
        starts, _ = chapter_frames(fps)
        with open_page() as (page, errors):
            beats = page.evaluate("window.vgBeats.chapters")
        self.assertFalse(errors)
        self.assertEqual([round(b * fps) for b in beats], starts)

    def test_copy_that_cannot_fit_and_short_chapters_are_refused(self) -> None:
        from videogenome.plugins import PluginError
        from videogenome.providers.procedural import ProceduralProvider
        provider = ProceduralProvider("procedural", {})
        props = catalog.get("scene.cutaway-explainer").data["params"]["properties"]
        heads = props["heads"]["default"]
        chips = props["chips"]["default"]
        labels = props["labels"]["default"]
        chapters = [5.5, 5, 6.5, 9, 10, 6, 7]
        for params, message in (
            ({"heads": ["W" * 48] + heads[1:]}, "does not fit"),
            ({"chips": chips[:5] + ["W" * 28] + chips[6:]}, "chip does not fit"),
            ({"labels": labels[:21] + ["W" * 40] + labels[22:]}, "label does not fit"),
            ({"chapters": chapters}, "chapter 1 needs at least 7"),
            ({"chapters": [5.5, 7.5, 6.5, 9, 10, 6, 7]}, "chapter 2 needs at least 12"),   # three 3D shots
        ):
            with self.subTest(message=message), tempfile.TemporaryDirectory() as directory:
                with self.assertRaisesRegex(PluginError, message):
                    provider.generate("procedural", {"recipe": "scene.cutaway-explainer", "media": "image", "width": 540,
                                                     "height": 960, "fps": 30, "duration_seconds": 58, "seed": 1,
                                                     "still_seconds": 2.0, "params": params}, Path(directory))


class BeeBuzzTests(unittest.TestCase):
    def test_bee_buzz_is_exactly_as_long_as_asked_and_loudness_normalised(self) -> None:
        import wave
        import numpy as np
        from videogenome.procedural import dsp
        from videogenome.providers.procedural import ProceduralProvider
        with tempfile.TemporaryDirectory() as directory:
            result = ProceduralProvider("procedural", {}).generate("procedural", {
                "recipe": "audio.transition", "preset": "bee-buzz", "media": "audio", "duration_seconds": 2.5,
                "seed": 3}, Path(directory))
            with wave.open(str(result.path)) as handle:
                rate, frames = handle.getframerate(), handle.getnframes()
                raw = np.frombuffer(handle.readframes(frames), np.uint8).reshape(-1, 3)
        audio = ((raw[:, 0].astype(np.int32) | (raw[:, 1].astype(np.int32) << 8)
                  | (raw[:, 2].astype(np.int8).astype(np.int32) << 16)).reshape(-1, 2) / 2 ** 23).astype(np.float32)
        self.assertEqual(len(audio), round(2.5 * rate))
        self.assertAlmostEqual(dsp.loudness_lufs(audio), -18.0, delta=1.0)
        middle, edge = audio[len(audio) // 2 - 2400: len(audio) // 2 + 2400], audio[:4800]
        self.assertGreater(np.abs(middle).mean(), 3 * np.abs(edge).mean(), "loudest as it passes")

    def test_long_high_pitched_buzz_stays_finite_and_normalised(self) -> None:
        import wave
        import numpy as np
        from videogenome.procedural import dsp
        from videogenome.providers.procedural import ProceduralProvider
        with tempfile.TemporaryDirectory() as directory:
            result = ProceduralProvider("procedural", {}).generate("procedural", {
                "recipe": "audio.transition", "preset": "bee-buzz", "media": "audio", "duration_seconds": 6.0,
                "seed": 5, "params": {"pitch": 12}}, Path(directory))
            with wave.open(str(result.path)) as handle:
                rate, frames = handle.getframerate(), handle.getnframes()
                raw = np.frombuffer(handle.readframes(frames), np.uint8).reshape(-1, 3)
        audio = ((raw[:, 0].astype(np.int32) | (raw[:, 1].astype(np.int32) << 8)
                  | (raw[:, 2].astype(np.int8).astype(np.int32) << 16)).reshape(-1, 2) / 2 ** 23).astype(np.float32)
        self.assertEqual(len(audio), round(6.0 * rate))
        self.assertTrue(np.isfinite(audio).all())
        self.assertAlmostEqual(dsp.loudness_lufs(audio), -18.0, delta=1.0)


if __name__ == "__main__":
    unittest.main()
