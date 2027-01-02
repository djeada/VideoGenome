"""Bundled moving previews, the Studio route that serves them, and GIF export."""
from __future__ import annotations

import io
import json
import re
import shutil
import subprocess
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from contextlib import redirect_stdout
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

from tests.test_cockpits import service
from tools import studio_media
from videogenome import previews
from videogenome.__main__ import main
from videogenome.compiler import ProductionError
from videogenome.gif import export_gif
from videogenome.studio import STATIC, Studio

HAS_FFMPEG = bool(shutil.which("ffmpeg") and shutil.which("ffprobe"))
SIZE_BUDGET = 25 * 1024 * 1024


class GifWarningTests(unittest.TestCase):
    def test_warning_uses_exported_time_range(self) -> None:
        for start, seconds, truncated, expected in (
            (0, 30, True, "0s to 30s"),
            (10, 30, True, "10s to 40s"),
            (1.25, 12.5, True, "1.25s to 13.75s"),
            (10, 5, False, None),
        ):
            with self.subTest(start=start, seconds=seconds):
                info = {"output": "clip.gif", "bytes": 128, "seconds": seconds,
                        "fps": 12, "truncated": truncated}
                stdout = io.StringIO()
                with patch("videogenome.gif.export_gif", return_value=info), redirect_stdout(stdout):
                    self.assertEqual(main(["gif", "input.mp4", "--start", str(start), "-o", "clip.gif"]), 0)
                warnings = [line for line in stdout.getvalue().splitlines() if line.startswith("WARNING")]
                if expected is None:
                    self.assertEqual(warnings, [])
                else:
                    self.assertEqual(len(warnings), 1)
                    self.assertIn(expected, warnings[0])


def featured(name: str) -> list[str]:
    """One of the front page's hand-picked lists, as written in media.js."""
    source = (STATIC / "media.js").read_text(encoding="utf-8")
    body = re.search(rf"const {name} = \[(.*?)\];", source, re.S).group(1)
    return re.findall(r'"([^"]+)"', body)


class PreviewFreshnessTests(unittest.TestCase):
    def setUp(self) -> None:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        (self.root / "still.jpg").write_bytes(b"poster")
        self.poster = {"poster": "still.jpg", "source_sha256": "current"}

    def check(self, task: tuple, entries: dict) -> list:
        with patch.object(studio_media, "PREVIEW_ROOT", self.root), patch.object(studio_media, "plan", return_value=[task]):
            return studio_media.stale({task[0]: entries})

    def test_checks_declared_clips_but_accepts_poster_only(self) -> None:
        task = ("recipes", "sample", "current", None)
        self.assertEqual(self.check(task, {"sample": self.poster}), [])
        for key, name in (("video", "sample.mp4"), ("audio_file", "sound.m4a")):
            with self.subTest(key=key):
                entry = {**self.poster, key: name, "audio": True}
                self.assertEqual(self.check(task, {"sample": entry}), [task])
                (self.root / name).write_bytes(b"clip")
                self.assertEqual(self.check(task, {"sample": entry}), [])
        self.assertEqual(self.check(task, {"sample": {**self.poster, "poster": "gone.jpg"}}), [task])
        self.assertEqual(self.check(task, {"sample": {**self.poster, "source_sha256": "old"}}), [task])

    def test_formats_are_checked_individually_and_rebuilt_together(self) -> None:
        task = ("formats", "all", "current", None)
        entries = {name: self.poster.copy() for name in studio_media.FORMAT_IDS}
        self.assertEqual(self.check(task, entries), [])
        entries["9x16"]["video"] = "gone.mp4"
        self.assertEqual(self.check(task, entries), [task])
        del entries["1x1"]
        self.assertEqual(self.check(task, entries), [task])
        (self.root / "gone.mp4").write_bytes(b"clip")
        self.assertEqual(self.check(task, entries), [task])
        entries["1x1"] = {**self.poster, "source_sha256": "old"}
        self.assertEqual(self.check(task, entries), [task])


class BundledPreviewTests(unittest.TestCase):
    def test_every_listed_file_exists_and_the_set_stays_small(self) -> None:
        manifest = previews.manifest()
        listed = [entry[key] for kind in manifest.values() for entry in kind.values()
                  for key in ("video", "audio_file", "poster") if isinstance(entry.get(key), str)]
        self.assertGreater(len(listed), 100)
        for relative in listed:
            with self.subTest(file=relative):
                path = previews.PREVIEW_ROOT / relative
                self.assertTrue(path.is_file() and path.stat().st_size > 0)
        total = sum(p.stat().st_size for p in previews.PREVIEW_ROOT.rglob("*") if p.is_file())
        self.assertLess(total, SIZE_BUDGET, "previews ship with the package: re-encode before adding more")

    def test_the_front_page_has_no_holes(self) -> None:
        manifest = previews.manifest()
        for listing, kind in (("FEATURED", "templates"), ("WALL", "templates"), ("LOOK_STRIP", "styles")):
            for name in featured(listing):
                with self.subTest(listing=listing, name=name):
                    self.assertIn(name, manifest[kind])
        self.assertEqual(sorted(manifest["formats"]), ["16x9", "1x1", "9x16"])


class MediaRouteTests(unittest.TestCase):
    def setUp(self) -> None:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.studio = Studio(service(Path(temp.name)), port=0)
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), self.studio.handler())
        self.studio.port = self.httpd.server_address[1]
        thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(self.httpd.server_close)
        self.addCleanup(self.httpd.shutdown)

    def get(self, path: str, headers: dict | None = None) -> tuple[int, bytes, dict]:
        request = urllib.request.Request(f"http://127.0.0.1:{self.studio.port}{path}", headers=headers or {})
        try:
            with urllib.request.urlopen(request) as response:
                return response.status, response.read(), dict(response.headers)
        except urllib.error.HTTPError as exc:
            return exc.code, exc.read(), dict(exc.headers)

    def test_previews_need_the_token_support_ranges_and_stay_inside_their_folder(self) -> None:
        video = "/media/" + previews.manifest()["formats"]["16x9"]["video"]
        self.assertEqual(self.get(video)[0], 403)
        _, _, headers = self.get(f"/?token={self.studio.token}")
        cookie = {"Cookie": headers["Set-Cookie"].split(";")[0]}
        status, body, headers = self.get(video, cookie)
        self.assertEqual((status, headers["Content-Type"]), (200, "video/mp4"))
        status, part, _ = self.get(video, cookie | {"Range": "bytes=0-99"})
        self.assertEqual((status, part), (206, body[:100]))
        for escape in ("/media/../pyproject.toml", "/media/%2e%2e/pyproject.toml", "/media/%2Fetc%2Fpasswd",
                       "/media/a%00b", "/files/a%00b", "/static/a%00b"):
            with self.subTest(path=escape):
                self.assertEqual(self.get(escape, cookie)[0], 404)
        status, body, _ = self.get("/api/showcase", cookie)
        self.assertEqual(status, 200)
        self.assertTrue(json.loads(body)["templates"]["social.painted-story"]["video"].startswith("/media/"))


@unittest.skipUnless(HAS_FFMPEG, "FFmpeg is required")
class GifTests(unittest.TestCase):
    def setUp(self) -> None:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.video = self.root / "clip.mp4"
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi",
                        "-i", "testsrc=size=640x360:rate=30:duration=2", "-pix_fmt", "yuv420p", str(self.video)],
                       check=True)

    def test_a_window_of_a_video_becomes_a_looping_gif(self) -> None:
        result = export_gif(self.video, self.root / "out.gif", width=240, fps=10, start=0.5, seconds=1.0)
        data = Path(result["output"]).read_bytes()
        self.assertEqual(data[:6], b"GIF89a")
        self.assertEqual(int.from_bytes(data[6:8], "little"), 240)
        self.assertIn(b"NETSCAPE2.0", data)
        self.assertEqual((result["seconds"], result["truncated"]), (1.0, False))

    def test_failed_export_preserves_existing_gif_and_leaves_no_partial_file(self) -> None:
        output = self.root / "out.gif"
        export_gif(self.video, output, width=240, fps=10, seconds=1.0)
        original = output.read_bytes()
        before = set(self.root.iterdir())

        def failed_encode(command, **kwargs):
            Path(command[-1]).write_bytes(b"incomplete GIF")
            return subprocess.CompletedProcess(command, 1, "", "encoding failed")

        with patch("videogenome.render.probe", return_value={"format": {"duration": "2"}}), \
                patch("videogenome.gif.subprocess.run", side_effect=failed_encode):
            for target in (output, self.root / "new.gif"):
                with self.subTest(target=target.name), self.assertRaisesRegex(ProductionError, "encoding failed"):
                    export_gif(self.video, target, width=240, fps=10, seconds=1.0)

        self.assertEqual(output.read_bytes(), original)
        self.assertEqual(set(self.root.iterdir()), before)

    def test_successful_export_replaces_the_previous_gif(self) -> None:
        output = self.root / "out.gif"
        export_gif(self.video, output, width=240, fps=10, seconds=1.0)
        result = export_gif(self.video, output, width=120, fps=10, seconds=1.0)
        data = output.read_bytes()
        self.assertEqual(data[:6], b"GIF89a")
        self.assertEqual(int.from_bytes(data[6:8], "little"), 120)
        self.assertEqual(result["bytes"], len(data))
        self.assertEqual(set(self.root.iterdir()), {self.video, output})
        with self.assertRaisesRegex(ProductionError, "must not overwrite the source"):
            export_gif(output, output)
        self.assertEqual(output.read_bytes(), data)

    def test_export_to_symlink_keeps_the_link_and_replaces_its_target(self) -> None:
        output = self.root / "out.gif"
        target = self.root / "target.gif"
        try:
            output.symlink_to(target)
        except (OSError, NotImplementedError):
            self.skipTest("Symlinks are not available")
        export_gif(self.video, output, width=120, fps=10, seconds=1.0)
        self.assertTrue(output.is_symlink())
        self.assertEqual(target.read_bytes()[:6], b"GIF89a")

    def test_unreasonable_requests_are_refused(self) -> None:
        for options in ({"width": 4000}, {"fps": 60}, {"start": 9.0}, {"seconds": 120}, {"start": -1}):
            with self.subTest(options=options), self.assertRaises(ProductionError):
                export_gif(self.video, self.root / "out.gif", **options)
        with self.assertRaises(ProductionError):
            export_gif(self.video, self.root / "out.mp4")
        self.assertFalse((self.root / "out.gif").exists())

    def test_studio_only_converts_its_own_runs(self) -> None:
        studio_service = service(self.root / "workspace")
        for name in ("../clip", str(self.root), "missing-run"):
            with self.subTest(name=name), self.assertRaises(ProductionError):
                studio_service.gif(name)


if __name__ == "__main__":
    unittest.main()
