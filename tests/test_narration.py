"""One recording, read with pauses, is split into a template's voice slots, or refused."""
from __future__ import annotations

import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from struct import unpack

from videogenome.compiler import ProductionError, compile_job, find_template, read_json
from videogenome.narration import split, voice_slots
from videogenome.resources import DATA_ROOT

JOB = DATA_ROOT / "examples" / "cutaway-explainer" / "job.json"
RIGHTS = {"speaker": "Test narrator", "license": "Owned by the narrator", "evidence": "Recorded for this test"}


def reading(path: Path, spans: list[tuple[float, float]], length: float) -> Path:
    """A tone wherever someone is speaking, silence in between."""
    on = "+".join(f"between(t,{a},{b})" for a, b in spans)
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i",
                    f"aevalsrc='0.3*sin(2*PI*220*t)*({on})':s=48000:d={length}", str(path)], check=True)
    return path


@unittest.skipUnless(shutil.which("ffmpeg"), "FFmpeg required")
class NarrationSplitTests(unittest.TestCase):
    def setUp(self) -> None:
        self.directory = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.directory)
        self.job = self.directory / "job.json"
        shutil.copy(JOB, self.job)
        self.slots = voice_slots(read_json(find_template("educational.cutaway-explainer")))

    def spans(self, count: int, seconds: float = 3.0) -> list[tuple[float, float]]:
        return [(1 + 5 * i, 1 + 5 * i + seconds) for i in range(count)]

    def test_slots_follow_the_narration_order(self) -> None:
        self.assertEqual([name for name, _ in self.slots][:3], ["hook_voice", "wax_voice", "building_voice"])

    def test_each_paragraph_becomes_an_owned_clip_as_long_as_its_track(self) -> None:
        recording = reading(self.directory / "take.wav", self.spans(len(self.slots)), 5 * len(self.slots) + 2)
        rows = split(recording, self.job, consent="Given for this test", **RIGHTS)
        self.assertEqual([r["input"] for r in rows], [name for name, _ in self.slots])
        job = json.loads(self.job.read_text(encoding="utf-8"))
        for (name, frames), row in zip(self.slots, rows):
            with self.subTest(slot=name):
                asset = job["assets"][job["inputs"][name]]
                self.assertEqual(asset["origin"]["type"], "owned")
                self.assertEqual(asset["rights"]["consent"], "Given for this test")
                self.assertAlmostEqual(row["from"], 1 + 5 * rows.index(row), delta=0.1)
                probe = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of",
                                        "csv=p=0", str(self.directory / asset["path"])],
                                       capture_output=True, text=True, check=True)
                self.assertAlmostEqual(float(probe.stdout), frames / 30, delta=0.01)
        plan = compile_job(self.job, allow_pending=True)
        self.assertEqual(plan["output"]["height"], 1920)

    def test_a_paragraph_that_nearly_fills_its_track_keeps_its_ending(self) -> None:
        spans = [(1 + 6 * i, 4 + 6 * i) for i in range(len(self.slots))]
        # The first track holds 4.9 s. Its paragraph leaves only 20 ms for padding.
        spans[0] = (1, 5.88)
        recording = reading(self.directory / "take.wav", spans, 6 * len(self.slots) + 2)
        split(recording, self.job, **RIGHTS)

        clip = self.directory / "narration" / "hook_voice.wav"

        def peak_at(start: str) -> int:
            result = subprocess.run(["ffmpeg", "-v", "error", "-ss", start, "-i", str(clip),
                                     "-t", "0.01", "-ac", "1", "-f", "s16le", "-"],
                                    capture_output=True, check=True)
            return max(abs(sample) for sample in unpack(f"<{len(result.stdout) // 2}h", result.stdout))

        self.assertGreater(peak_at("4.88"), 0.9 * peak_at("1.00"))

    def test_short_pauses_do_not_leak_neighbouring_paragraphs(self) -> None:
        # Forty milliseconds of silence is shorter than either padding limit.
        spans = [(1 + 1.04 * i, 2 + 1.04 * i) for i in range(len(self.slots))]
        recording = reading(self.directory / "take.wav", spans, spans[-1][1] + 1)
        split(recording, self.job, min_gap=0.03, **RIGHTS)

        def peak_at(name: str, start: str, duration: str = "0.02") -> int:
            clip = self.directory / "narration" / f"{name}.wav"
            result = subprocess.run(["ffmpeg", "-v", "error", "-ss", start, "-i", str(clip),
                                     "-t", duration, "-ac", "1", "-f", "s16le", "-"],
                                    capture_output=True, check=True)
            return max(abs(sample) for sample in unpack(f"<{len(result.stdout) // 2}h", result.stdout))

        normal = peak_at("hook_voice", "0.5")
        self.assertGreater(normal, 100)
        # The following paragraph used to be audible in the first clip's tail,
        # and the preceding paragraph in the second clip's lead-in.
        self.assertLess(peak_at("hook_voice", "1.12"), normal * 0.01)
        self.assertLess(peak_at("wax_voice", "0.004", "0.012"), normal * 0.01)
        self.assertGreater(peak_at("wax_voice", "0.99"), normal * 0.9)

    def test_a_missing_pause_is_refused(self) -> None:
        recording = reading(self.directory / "take.wav", self.spans(len(self.slots) - 1), 5 * len(self.slots))
        with self.assertRaisesRegex(ProductionError, f"Heard {len(self.slots) - 1} paragraphs"):
            split(recording, self.job, **RIGHTS)

    def test_a_paragraph_longer_than_its_track_is_refused_not_cut(self) -> None:
        spans = [(1 + 12 * i, 1 + 12 * i + (10 if i == 0 else 3)) for i in range(len(self.slots))]
        recording = reading(self.directory / "take.wav", spans, 12 * len(self.slots) + 2)
        with self.assertRaisesRegex(ProductionError, r"hook_voice runs 10\.0\ds"):
            split(recording, self.job, **RIGHTS)
        self.assertEqual(json.loads(self.job.read_text(encoding="utf-8")), json.loads(JOB.read_text(encoding="utf-8")))

    def test_clips_must_stay_in_the_job_directory_and_rights_must_be_stated(self) -> None:
        recording = reading(self.directory / "take.wav", self.spans(len(self.slots)), 5 * len(self.slots) + 2)
        with self.assertRaisesRegex(ProductionError, "inside the job's directory"):
            split(recording, self.job, out_dir=self.directory.parent, **RIGHTS)
        with self.assertRaisesRegex(ProductionError, "license"):
            split(recording, self.job, **{**RIGHTS, "license": ""})


if __name__ == "__main__":
    unittest.main()
