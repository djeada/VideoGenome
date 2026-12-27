"""The parallel runners behind CI must not lose work, and drafts must not pass for finished media."""
from __future__ import annotations

import importlib.util
import os
import shutil
import tempfile
import unittest
from collections import Counter
from pathlib import Path
from unittest import mock

from tests.sharing import SHARE_ENV, share
from tools import render_samples, run_tests
from videogenome.compiler import ROOT
from videogenome.plugins import PluginError
from videogenome.produce import _cache_key, _rights
from videogenome.profile import Profile
from videogenome.providers.procedural import ProceduralProvider

HAS_BROWSER = bool(importlib.util.find_spec("playwright")) and bool(shutil.which("ffmpeg") and shutil.which("ffprobe"))


class PartitionTests(unittest.TestCase):
    def test_every_test_runs_exactly_once_over_all_parts(self) -> None:
        work = run_tests.units()
        everything = {case.id() for case in run_tests._cases(unittest.defaultTestLoader.loadTestsFromNames(
            [f"tests.{path.stem}" for path in (ROOT / "tests").glob("test_*.py")]))}
        for parts in (1, 4, 7):
            with self.subTest(parts=parts):
                spread = [unit for index in range(parts) for unit in run_tests.part(work, index, parts)]
                self.assertEqual(Counter((tuple(names), piece) for _, names, piece in spread),
                                 Counter((tuple(names), piece) for _, names, piece in work))
                self.assertEqual({name for _, names, _ in spread for name in names}, everything)
        whole = [name for _, names, piece in work if piece == "0/1" for name in names]
        self.assertEqual(len(whole), len(set(whole)))
        for name in everything - set(whole):  # Split tests: every share of one, once each.
            pieces = sorted(piece for _, names, piece in work if names == [name])
            self.assertEqual(pieces, [f"{index}/{len(pieces)}" for index in range(len(pieces))])

    def test_shares_cover_every_item_once(self) -> None:
        items = list(range(11))
        self.assertEqual(share(items), items)
        shares = []
        for index in range(4):
            with mock.patch.dict(os.environ, {SHARE_ENV: f"{index}/4"}):
                shares += share(iter(items))
        self.assertEqual(sorted(shares), items)

    def test_every_scene_sample_is_drafted_once(self) -> None:
        work = render_samples.samples()
        self.assertGreater(len(work), 30)
        spread = [item for index in range(3) for item in run_tests.part(work, index, 3)]
        self.assertEqual(sorted(job for _, job, _ in spread), sorted(job for _, job, _ in work))


class DraftTests(unittest.TestCase):
    REQUEST = {"recipe": "scene.title-sting", "media": "video", "width": 320, "height": 180, "fps": 24,
               "duration_seconds": 5.0, "seed": 1}

    def test_only_the_draft_pipeline_drafts_and_its_media_is_never_mistaken_for_final(self) -> None:
        draft, final = Profile.load("procedural-draft"), Profile.load("procedural")
        chains = [[(p.provider(name), step) for name, step in p.routes_for("procedural")[0]] for p in (draft, final)]
        self.assertEqual([c[0][0].config.get("draft_frame_step") for c in chains], [12, None])
        self.assertNotEqual(*(_cache_key(chain, self.REQUEST, {}) for chain in chains))
        self.assertEqual(draft.routes_for("music"), final.routes_for("music"))
        rights = {"license": "MIT", "evidence": "test"}
        for metadata, flagged in (({"rights": rights, "placeholder": True}, True), ({"rights": rights}, False)):
            self.assertEqual(_rights(chains[0], [{"metadata": metadata}])[1], flagged)

    def test_a_draft_step_must_skip_frames(self) -> None:
        for step in (1, 31, 2.5):
            with self.subTest(step=step), self.assertRaises(PluginError):
                from videogenome.plugins import instantiate
                instantiate("provider", "d", {"type": "procedural", "config": {"draft_frame_step": step}},
                            base_dir=ROOT)

    @unittest.skipUnless(HAS_BROWSER, "FFmpeg and playwright required")
    def test_a_draft_keeps_the_exact_length_and_size(self) -> None:
        from videogenome.render import probe
        # 120 frames in steps of 7: the last held picture is cut short, not dropped or extended.
        provider = ProceduralProvider("draft", {"draft_frame_step": 7})
        with tempfile.TemporaryDirectory() as directory:
            result = provider.generate("procedural", self.REQUEST, Path(directory))
            report = probe(result.path, count_frames=True)
        stream = next(s for s in report["streams"] if s["codec_type"] == "video")
        self.assertEqual((int(stream["nb_read_frames"]), stream["width"], stream["height"]), (120, 320, 180))
        self.assertAlmostEqual(float(report["format"]["duration"]), 5.0, places=2)
        self.assertTrue(result.metadata["placeholder"])
        self.assertEqual(result.metadata["draft_frame_step"], 7)


if __name__ == "__main__":
    unittest.main()
