"""Render the animated GIFs shown in the README from the recipes in this repository.

    python -m tools.readme_media [--work DIR] [--only NAME]

Every clip is a procedural recipe drawn with the style gallery's invented sample
copy (styles/gallery/content.json) or the recipe's own defaults, so the GIFs show
what the code renders and nothing else. Clips are cached in --work; the GIFs are
written to docs/media/. Needs FFmpeg and the browser extra (playwright).
"""
from __future__ import annotations

import argparse
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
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
        colours: int = 160) -> None:
    """Trim each clip to its window, scale it to `tile`, lay the tiles out in a grid and encode a looping GIF."""
    rows = -(-len(inputs) // columns)
    args, chains = [], []
    for i, (path, start) in enumerate(inputs):
        args += ["-ss", f"{start}", "-t", f"{seconds}", "-i", str(path)]
        chains.append(f"[{i}:v]fps={FPS},scale={tile[0]}:{tile[1]}:flags=lanczos,setsar=1[v{i}]")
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


def build(work: Path, only: str | None) -> None:
    MEDIA.mkdir(parents=True, exist_ok=True)
    size = (640, 360)   # the smallest size the pixel looks fit
    jobs = {(r, p) for _, r, p, _ in SHOWCASE} | set(STORY_LOOKS) | set(COUNTER_LOOKS)
    shaped = [(FORMATS[0], FORMATS[1], shape) for shape in SHAPES.values()]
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


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--work", type=Path, default=Path(tempfile.gettempdir()) / "videogenome-readme-media")
    parser.add_argument("--only", choices=["showcase", "story-looks", "counter-looks", "formats"])
    args = parser.parse_args(argv)
    args.work.mkdir(parents=True, exist_ok=True)
    build(args.work, args.only)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
