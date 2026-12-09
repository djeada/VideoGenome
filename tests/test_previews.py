"""Bundled moving previews, the Studio route that serves them, and GIF export."""
from __future__ import annotations

import json
import re
import shutil
import subprocess
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

from tests.test_cockpits import service
from videogenome import previews
from videogenome.compiler import ProductionError
from videogenome.gif import export_gif
from videogenome.studio import STATIC, Studio

HAS_FFMPEG = bool(shutil.which("ffmpeg") and shutil.which("ffprobe"))
SIZE_BUDGET = 25 * 1024 * 1024


def featured(name: str) -> list[str]:
    """One of the front page's hand-picked lists, as written in media.js."""
    source = (STATIC / "media.js").read_text(encoding="utf-8")
    body = re.search(rf"const {name} = \[(.*?)\];", source, re.S).group(1)
    return re.findall(r'"([^"]+)"', body)


class BundledPreviewTests(unittest.TestCase):
    def test_every_listed_file_exists_and_the_set_stays_small(self) -> None:
        manifest = previews.manifest()
        listed = [entry[key] for kind in manifest.values() for entry in kind.values()
                  for key in ("video", "audio", "poster") if isinstance(entry.get(key), str)]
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
