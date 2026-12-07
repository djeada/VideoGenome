"""Job contracts of the painted-story and collage-story templates.

Layout fit and rendered output are covered by test_formats (every format) and the
CI scene renders; these cases cover what a job may and may not contain.
"""
from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from videogenome.compiler import ROOT, ProductionError, compile_job, find_template, read_json

TEMPLATES = {
    "painted-story": {"picture": "painting", "required": "line_2", "choice": "look"},
    "collage-story": {"picture": "collage", "required": "headline", "choice": "motif_1"},
}


class PictureTemplateJobTests(unittest.TestCase):
    def compile(self, job: dict) -> dict:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "job.json"
            path.write_text(json.dumps(job), encoding="utf-8")
            (Path(directory) / "still.png").write_bytes(b"not a video")
            return compile_job(path, allow_pending=True)

    def sample(self, name: str) -> dict:
        return read_json(ROOT / "examples" / name / "job.json")

    def test_the_sample_job_compiles_to_the_stated_length_with_its_media_pending(self) -> None:
        for name, slots in TEMPLATES.items():
            with self.subTest(template=name):
                plan = self.compile(self.sample(name))
                self.assertEqual(plan["total_frames"], 540)
                self.assertIn(slots["picture"], plan["pending_inputs"])

    def test_sound_cues_stay_inside_the_picture(self) -> None:
        for name in TEMPLATES:
            blueprint = read_json(find_template(f"social.{name}", []))
            total = sum(scene["duration_frames"] for scene in blueprint["scenes"])
            for track in blueprint["timeline"]["audio_tracks"]:
                with self.subTest(template=name, track=track["id"]):
                    self.assertLessEqual(track["start_frame"] + track["duration_frames"], total)

    def test_missing_copy_and_unlisted_choices_are_refused(self) -> None:
        for name, slots in TEMPLATES.items():
            with self.subTest(template=name, case="missing"):
                job = self.sample(name)
                del job["inputs"][slots["required"]]
                with self.assertRaisesRegex(ProductionError, "Missing required input"):
                    self.compile(job)
            with self.subTest(template=name, case="choice"):
                job = self.sample(name)
                job["inputs"][slots["choice"]] = "oil-on-canvas"
                with self.assertRaisesRegex(ProductionError, "must be one of"):
                    self.compile(job)

    def test_a_still_cannot_stand_in_for_the_rendered_picture(self) -> None:
        for name, slots in TEMPLATES.items():
            with self.subTest(template=name):
                job = self.sample(name)
                job["assets"] = {"still": {
                    "path": "still.png", "kind": "image",
                    "rights": {"cleared": True, "license": "CC0-1.0", "evidence": "test fixture"},
                    "origin": {"type": "generated", "description": "test fixture"},
                }}
                job["inputs"][slots["picture"]] = "still"
                with self.assertRaisesRegex(ProductionError, "declared video asset"):
                    self.compile(job)


if __name__ == "__main__":
    unittest.main()
