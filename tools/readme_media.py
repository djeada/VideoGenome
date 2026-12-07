"""Render the animated GIFs shown in the README from the recipes in this repository.

    python -m tools.readme_media [--work DIR] [--only NAME]

Every clip is a procedural recipe drawn with the style gallery's invented sample
copy (styles/gallery/content.json) or the recipe's own defaults, so the GIFs show
what the code renders and nothing else. Clips are cached in --work; the GIFs are
written to docs/media/. studio.gif is a recording of the Studio itself, driven by
a script against a temporary workspace, playing the previews that ship in
previews/ (see tools/studio_media.py). Needs FFmpeg and the browser extra
(playwright).
"""
from __future__ import annotations

import argparse
import subprocess
import tempfile
import threading
from concurrent.futures import ThreadPoolExecutor
from http.server import ThreadingHTTPServer
from pathlib import Path

from videogenome.compiler import ROOT
from videogenome.providers.procedural import ProceduralProvider
from videogenome.style_gallery import content, still_request

MEDIA = ROOT / "docs" / "media"
FPS = 12

# (name, recipe, preset, second the GIF window starts in the sample clip)
SHOWCASE = [
    ("kinetic", "scene.kinetic-type", "ink", 0.6),
    ("comic", "scene.character-story", "comic-panels", 7.0),
    ("shadow", "scene.puppet-story", "shadow-puppet", 7.0),
    ("lowpoly", "scene.lowpoly-world", "neon", 4.0),
    ("counter", "scene.stat-reveal", "whiteboard", 0.4),
    ("route", "scene.route-map", "atlas", 2.0),
    ("chalk", "scene.sketch-explainer", "chalkboard", 2.0),
    ("product", "scene.product-3d", "amber", 1.0),
    ("diorama", "scene.diorama-story", "cardboard", 7.0),
]
STORY_LOOKS = [
    ("scene.character-story", "pixel"), ("scene.character-story", "stick-figure"),
    ("scene.character-story", "anime-cel"), ("scene.character-story", "rubber-hose"),
    ("scene.puppet-story", "shadow-puppet"), ("scene.puppet-story", "stop-motion-clay"),
    ("scene.puppet-story", "paper-cutout"), ("scene.puppet-story", "sand-animation"),
]
COUNTER_LOOKS = [("scene.stat-reveal", p) for p in ("whiteboard", "swiss", "editorial", "chalkboard")]
PAINT_LOOKS = [("scene.painted-story", p) for p in
               ("watercolour", "ink-wash", "coloured-pencil", "graphite", "cyanotype", "mosaic", "stained-glass",
                "cross-stitch")]
COLLAGE_LOOKS = [("scene.collage-story", p) for p in
                 ("american-retro", "swiss-modern", "punk-zine", "constructivist", "seventies-groovy", "newsprint",
                  "atomic-age", "gilded-deco")]
NAMES = ["showcase", "story-looks", "counter-looks", "formats", "painted-looks", "collage-looks", "studio"]
# One job laid out for every delivery shape: (recipe, preset, start).
FORMATS = ("scene.sketch-explainer", "sketchnote", 4.5)
SHAPES = {"16x9": (640, 360), "9x16": (360, 640), "1x1": (540, 540)}


def clip(work: Path, recipe: str, preset: str, size: tuple[int, int]) -> Path:
    """The whole sample animation at `size`, rendered once and cached."""
    out = work / f"{recipe.split('.')[1]}-{preset}-{size[0]}x{size[1]}.mp4"
    if out.exists():
        return out
    shared = content()
    if recipe in shared["recipes"]:
        _, request = still_request(shared, {"recipe": recipe, "preset": preset}, "16x9")
    else:   # no gallery sample: the recipe's own defaults
        request = {"recipe": recipe, "preset": preset, "duration_seconds": 12, "seed": 7, "params": {}}
    request |= {"media": "video", "width": size[0], "height": size[1], "fps": FPS}
    request.pop("still_seconds", None)
    with tempfile.TemporaryDirectory() as directory:
        result = ProceduralProvider("procedural", {}).generate("procedural", request, Path(directory))
        out.write_bytes(result.path.read_bytes())
    return out


def ffmpeg(*args: str) -> None:
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args], check=True)


def gif(inputs: list[tuple[Path, float]], seconds: float, tile: tuple[int, int], columns: int, out: Path,
        colours: int = 160, fps: int = FPS, degrain: bool = False) -> None:
    """Trim each clip to its window, scale it to `tile`, lay the tiles out in a grid and encode a looping GIF."""
    rows = -(-len(inputs) // columns)
    args, chains = [], []
    for i, (path, start) in enumerate(inputs):
        args += ["-ss", f"{start}", "-t", f"{seconds}", "-i", str(path)]
        smooth = ",hqdn3d=8:6:10:8" if degrain else ""   # GIF cannot compress paper grain
        chains.append(f"[{i}:v]fps={fps},scale={tile[0]}:{tile[1]}:flags=lanczos{smooth},setsar=1[v{i}]")
    layout = "|".join(f"{(i % columns) * tile[0]}_{(i // columns) * tile[1]}" for i in range(len(inputs)))
    stack = "".join(f"[v{i}]" for i in range(len(inputs)))
    grid = f"{stack}xstack=inputs={len(inputs)}:layout={layout}:fill=black[g]" if len(inputs) > 1 else "[v0]copy[g]"
    palette = (f"[g]split[a][b];[a]palettegen=max_colors={colours}:stats_mode=diff[p];"
               "[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle")
    ffmpeg(*args, "-filter_complex", ";".join(chains) + ";" + grid + ";" + palette, "-loop", "0", str(out))
    print(f"wrote {out.relative_to(ROOT)} ({out.stat().st_size / 1e6:.1f} MB, {columns}x{rows} tiles)")


def side_by_side(inputs: list[tuple[Path, float]], seconds: float, height: int, out: Path) -> None:
    """Clips of different shapes at one height, side by side with a gap, as a looping GIF."""
    args, chains = [], []
    for i, (path, start) in enumerate(inputs):
        args += ["-ss", f"{start}", "-t", f"{seconds}", "-i", str(path)]
        chains.append(f"[{i}:v]fps={FPS},scale=-2:{height}:flags=lanczos,setsar=1,pad=iw+16:ih:0:0:color=white[v{i}]")
    stack = "".join(f"[v{i}]" for i in range(len(inputs)))
    palette = ("split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];"
               "[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle")
    ffmpeg(*args, "-filter_complex", ";".join(chains) + f";{stack}hstack=inputs={len(inputs)},crop=iw-16:ih:0:0," + palette,
           "-loop", "0", str(out))
    print(f"wrote {out.relative_to(ROOT)} ({out.stat().st_size / 1e6:.1f} MB)")


def studio_tour(work: Path, out: Path) -> None:
    """Drive the real Studio in a headless browser, record it and keep the recording as a GIF."""
    from playwright.sync_api import sync_playwright

    from videogenome.gif import export_gif
    from videogenome.profile import Profile
    from videogenome.service import Service, Workspace
    from videogenome.studio import Studio

    with tempfile.TemporaryDirectory() as directory:
        studio = Studio(Service(Profile.load(), Workspace(Path(directory))), port=0)
        httpd = ThreadingHTTPServer(("127.0.0.1", 0), studio.handler())
        studio.port = httpd.server_address[1]
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        size = {"width": 1280, "height": 800}
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch()
                # Load once so that the recording starts on a filled page.
                context = browser.new_context(viewport=size)
                page = context.new_page()
                page.goto(studio.url)
                page.locator("#wall .wall-tile").first.wait_for()
                cookies = context.cookies()
                context.close()
                context = browser.new_context(viewport=size, record_video_dir=directory, record_video_size=size)
                context.add_cookies(cookies)
                page = context.new_page()
                began = page.evaluate("performance.now()")
                page.goto(f"http://127.0.0.1:{studio.port}/")
                page.locator("#wall .wall-tile").first.wait_for()
                skip = (page.evaluate("performance.now()") - began) / 1000

                def scroll(selector: str, offset: int = 90) -> None:
                    page.evaluate("""([selector, offset]) => window.scrollTo({behavior: "smooth",
                        top: document.querySelector(selector).getBoundingClientRect().top + scrollY - offset})""",
                                  [selector, offset])

                page.wait_for_timeout(3200)
                scroll("#home-wall")
                page.wait_for_timeout(3000)
                scroll("#home-looks")
                page.wait_for_timeout(1500)
                for style in (1, 3, 6):
                    page.locator("#look-chips button").nth(style).click()
                    page.wait_for_timeout(1100)
                page.locator('.tab[data-view="styles"]').click()
                page.wait_for_timeout(600)
                for style in ("mosaic", "punk-zine", "ink-wash"):
                    page.locator(f'#styles [data-style="{style}"] [data-compare]').click()
                page.evaluate("window.scrollTo(0, 0)")
                page.wait_for_timeout(3000)
                page.locator('.tab[data-view="make"]').click()
                page.locator("#template-select").select_option("social.painted-story")
                page.get_by_role("button", name="Try sample copy", exact=True).click()
                picker = page.locator(".look-picker").first
                picker.wait_for()
                for look in ("Mosaic", "Stained Glass", "Ink Wash"):
                    picker.get_by_role("button", name=look).click()
                    page.wait_for_timeout(1700)
                video = page.video
                context.close()
                recording = Path(video.path())
                browser.close()
        finally:
            httpd.shutdown()
            httpd.server_close()
            studio.jobs.pool.shutdown(wait=True)
        info = export_gif(recording, out, width=800, fps=8, start=max(0.0, skip))
        print(f"wrote {out.relative_to(ROOT)} ({info['bytes'] / 1e6:.1f} MB, {info['seconds']}s of Studio)")


def build(work: Path, only: str | None) -> None:
    MEDIA.mkdir(parents=True, exist_ok=True)
    size = (640, 360)   # the smallest size the pixel looks fit
    wanted = {"showcase": [(r, p) for _, r, p, _ in SHOWCASE], "story-looks": STORY_LOOKS,
              "counter-looks": COUNTER_LOOKS, "painted-looks": PAINT_LOOKS, "collage-looks": COLLAGE_LOOKS}
    jobs = {job for name, listed in wanted.items() if only in (None, name) for job in listed}
    shaped = [(FORMATS[0], FORMATS[1], shape) for shape in SHAPES.values()] if only in (None, "formats") else []
    with ThreadPoolExecutor(max_workers=4) as pool:
        clips = dict(zip(jobs, pool.map(lambda job: clip(work, *job, size), jobs)))
        formats = list(pool.map(lambda job: clip(work, *job), shaped))
    if only in (None, "showcase"):
        gif([(clips[(r, p)], start) for _, r, p, start in SHOWCASE], 6.0, (320, 180), 3, MEDIA / "showcase.gif")
    if only in (None, "story-looks"):
        gif([(clips[job], 6.5) for job in STORY_LOOKS], 6.0, (320, 180), 4, MEDIA / "story-looks.gif")
    if only in (None, "counter-looks"):
        gif([(clips[job], 0.6) for job in COUNTER_LOOKS], 5.5, (400, 225), 2, MEDIA / "counter-looks.gif")
    if only in (None, "formats"):
        side_by_side([(path, FORMATS[2]) for path in formats], 6.0, 400, MEDIA / "formats.gif")
    if only in (None, "painted-looks"):
        gif([(clips[job], 9.5) for job in PAINT_LOOKS], 6.0, (320, 180), 4, MEDIA / "painted-looks.gif",
            fps=8, degrain=True)
    if only in (None, "collage-looks"):
        gif([(clips[job], 13.0) for job in COLLAGE_LOOKS], 4.5, (320, 180), 4, MEDIA / "collage-looks.gif",
            fps=8, degrain=True)
    if only in (None, "studio"):
        studio_tour(work, MEDIA / "studio.gif")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--work", type=Path, default=Path(tempfile.gettempdir()) / "videogenome-readme-media")
    parser.add_argument("--only", choices=NAMES)
    args = parser.parse_args(argv)
    args.work.mkdir(parents=True, exist_ok=True)
    build(args.work, args.only)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
