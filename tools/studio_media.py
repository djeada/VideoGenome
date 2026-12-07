"""Render the moving previews that ship with Studio (previews/).

    python -m tools.studio_media [--only templates|formats|styles|recipes] [--match TEXT]
    python -m tools.studio_media --check          # report missing or stale previews

Every clip is real output of this repository: templates render their bundled
sample job through the normal pipeline, styles and recipes run the procedural
provider with invented sample copy. A render that contains placeholder media is
never published as a preview. Templates that need voices, typing or 3D use the
open-source-local pipeline when KOKORO_PYTHON, TYPE_SIMULATOR_PYTHON,
TYPE_SIMULATOR_DIR and BLENDER_BIN are set; without them they are skipped.
Clips are small web copies; only changed sources are rendered again.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from videogenome.compiler import ROOT, find_template, read_json
from videogenome.previews import MANIFEST_NAME, PREVIEW_ROOT, source_hash

FPS = 20
LONG_SIDE = {"templates": 640, "formats": 640, "styles": 480, "recipes": 480}
CRF = {"templates": 31, "formats": 30, "styles": 31, "recipes": 31}
# Providers a template may need beyond the procedural pipeline.
LOCAL_CAPABILITIES = {"speech", "typing", "render_3d"}
LOCAL_ENV = ("KOKORO_PYTHON", "TYPE_SIMULATOR_PYTHON", "TYPE_SIMULATOR_DIR", "BLENDER_BIN")
# Templates whose sample needs media from the network or from the person.
EXCLUDED = {"educational.cc0-documentary": "downloads third-party footage at render time",
            "educational.captioned-explainer": "its sample assets are test fixtures",
            "reference.hybrid-assembly-smoke": "a renderer test, not a video class"}


def run(command: list[str], **kwargs) -> subprocess.CompletedProcess:
    done = subprocess.run(command, capture_output=True, text=True, check=False, **kwargs)
    if done.returncode:
        raise RuntimeError((done.stderr or done.stdout).strip()[-900:])
    return done


def ffmpeg(*args: str) -> None:
    run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args])


def web_copy(source: Path, kind: str, name: str, *, start: float = 0.0, seconds: float | None = None,
             poster_at: float | None = None, audio: bool = False, out_root: Path = PREVIEW_ROOT) -> dict:
    """A small, seekable H.264 copy and its poster frame."""
    folder = out_root / kind
    folder.mkdir(parents=True, exist_ok=True)
    video, poster = folder / f"{name}.mp4", folder / f"{name}.jpg"
    side = LONG_SIDE[kind]
    scale = (f"scale='if(gt(iw,ih),{side},-2)':'if(gt(iw,ih),-2,{side})':flags=lanczos,fps={FPS},"
             "format=yuv420p,setsar=1")
    window = (["-ss", f"{start:.3f}"] if start else []) + (["-t", f"{seconds:.3f}"] if seconds else [])
    sound = ["-c:a", "aac", "-b:a", "64k", "-ac", "2", "-ar", "44100"] if audio else ["-an"]
    ffmpeg(*window, "-i", str(source), "-vf", scale, "-c:v", "libx264", "-preset", "slow", "-crf", str(CRF[kind]),
           *sound, "-movflags", "+faststart", "-map_metadata", "-1", str(video))
    length = float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                        str(video)]).stdout.strip())
    at = length * 0.62 if poster_at is None else max(0.0, min(poster_at, length - 0.1))
    ffmpeg("-ss", f"{at:.3f}", "-i", str(video), "-frames:v", "1", "-q:v", "5", str(poster))
    size = run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                "-of", "csv=p=0:s=x", str(video)]).stdout.strip()
    width, height = (int(v) for v in size.split("x"))
    return {"video": f"{kind}/{name}.mp4", "poster": f"{kind}/{name}.jpg", "width": width, "height": height,
            "seconds": round(length, 2), "audio": audio}


# ---- templates and formats --------------------------------------------------------------
def sample_jobs() -> dict[str, Path]:
    found: dict[str, Path] = {}
    for path in sorted((ROOT / "examples").glob("*/job.json")):
        found.setdefault(read_json(path)["template"], path)
    return found


def needs_local(blueprint: dict) -> bool:
    wanted = {(spec.get("produce") or {}).get("capability") for spec in blueprint["inputs"].values()}
    return bool(wanted & LOCAL_CAPABILITIES)


def render_job(template_id: str, job: Path, work: Path, formats: list[str]) -> tuple[list[Path], dict]:
    """Run `videogenome make` on a copy of the sample job; return the outputs and the first receipt."""
    blueprint = read_json(find_template(template_id))
    local = needs_local(blueprint)
    if local and (missing := [name for name in LOCAL_ENV if not os.environ.get(name)]):
        raise LookupError(f"needs {', '.join(missing)}")
    copy = work / template_id
    shutil.rmtree(copy, ignore_errors=True)
    shutil.copytree(job.parent, copy)
    output = copy / "out.mp4"
    receipt = copy / "receipt.json"
    command = [sys.executable, "-m", "videogenome", "make", str(copy / job.name), "--pipeline",
               "open-source-local" if local else "procedural", "-o", str(output), "--receipt", str(receipt),
               "--no-deliverables"]
    for format_id in formats:
        command += ["--format", format_id]
    done = subprocess.run(command, capture_output=True, text=True, check=False, cwd=ROOT)
    if done.returncode not in (0, 3):  # 3: an automated gate failed; reported below.
        raise RuntimeError((done.stderr or done.stdout).strip()[-900:])
    outputs = ([output] if len(formats) <= 1 else
               [output.with_name(f"out.{f}.mp4") for f in formats])
    first = receipt if len(formats) <= 1 else receipt.with_name(f"receipt.{formats[0]}.json")
    data = read_json(first)
    if data["contains_placeholder_media"]:
        raise LookupError("the pipeline produced placeholder media")
    failed = [g["id"] for g in data["quality_gates"] if g["status"] == "failed"]
    if failed:
        raise RuntimeError(f"automated gates failed: {failed}")
    return outputs, data


def build_template(template_id: str, job: Path, work: Path) -> dict:
    outputs, receipt = render_job(template_id, job, work, [])
    entry = web_copy(outputs[0], "templates", template_id, audio=True)
    return {**entry, "template": template_id, "sample": job.parent.name,
            "loudness_lufs": receipt["measurements"].get("integrated_lufs")}


FORMAT_TEMPLATE = "educational.sketch-explainer"
FORMAT_IDS = ["16x9", "9x16", "1x1"]


def build_formats(work: Path) -> dict[str, dict]:
    job = sample_jobs()[FORMAT_TEMPLATE]
    outputs, _ = render_job(FORMAT_TEMPLATE, job, work / "formats", FORMAT_IDS)
    return {format_id: {**web_copy(path, "formats", format_id), "template": FORMAT_TEMPLATE}
            for format_id, path in zip(FORMAT_IDS, outputs)}


# ---- styles and recipes ------------------------------------------------------------------
def generate(request: dict, directory: Path) -> Path:
    from videogenome.providers.procedural import ProceduralProvider
    return ProceduralProvider("procedural", {}).generate("procedural", request, directory).path


def build_style(row: dict) -> dict:
    """Six seconds of the style's first implementation with the gallery's shared sample copy."""
    from videogenome.style_gallery import content, still_request
    impl = row["implementations"][0]
    _, request = still_request(content(), impl, "16x9")
    still = request.pop("still_seconds")
    request |= {"media": "video", "width": 960, "height": 540, "fps": FPS}
    total = request["duration_seconds"]
    window = min(6.0, total)
    start = max(0.0, min(still - 4.0, total - window))
    with tempfile.TemporaryDirectory(prefix="videogenome-media-") as directory:
        clip = generate(request, Path(directory))
        entry = web_copy(clip, "styles", row["id"], start=start, seconds=window, poster_at=still - start)
    return {**entry, "style": row["id"], "recipe": impl["recipe"], "preset": impl["preset"]}


def build_recipe(recipe_id: str) -> dict:
    """A short sample of a recipe that no template locks: its own defaults and first preset."""
    from videogenome.procedural import catalog
    recipe = catalog.get(recipe_id)
    media = recipe.data["media"]
    presets = sorted(recipe.data.get("presets", {}))
    request: dict = {"recipe": recipe_id, "seed": 7, "params": {}, "duration_seconds": 6}
    if presets:
        request["preset"] = presets[0]
    with tempfile.TemporaryDirectory(prefix="videogenome-media-") as directory:
        if "video" in media:
            request |= {"media": "video", "width": 960, "height": 540, "fps": FPS}
            entry = web_copy(generate(request, Path(directory)), "recipes", recipe_id)
        else:
            request |= {"media": "audio", "duration_seconds": 8}
            sound = generate(request, Path(directory))
            folder = PREVIEW_ROOT / "recipes"
            folder.mkdir(parents=True, exist_ok=True)
            audio, poster = folder / f"{recipe_id}.m4a", folder / f"{recipe_id}.jpg"
            ffmpeg("-i", str(sound), "-c:a", "aac", "-b:a", "96k", "-map_metadata", "-1", str(audio))
            ffmpeg("-i", str(sound), "-filter_complex",
                   "color=c=0x14171e:s=480x270[bg];[0:a]aformat=channel_layouts=mono,"
                   "showwavespic=s=440x180:colors=0xef6c4d[w];[bg][w]overlay=20:45", "-frames:v", "1",
                   "-q:v", "5", str(poster))
            entry = {"audio_file": f"recipes/{recipe_id}.m4a", "poster": f"recipes/{recipe_id}.jpg",
                     "seconds": 8, "audio": True}
    return {**entry, "recipe": recipe_id, "preset": request.get("preset")}


# ---- planning ------------------------------------------------------------------------------
def plan() -> list[tuple[str, str, str, object]]:
    """Every preview that should exist: (kind, name, source hash, builder argument)."""
    from videogenome import styles
    from videogenome.genomes import library
    jobs = sample_jobs()
    wanted: list[tuple[str, str, str, object]] = []
    for template_id, job in sorted(jobs.items()):
        if template_id not in EXCLUDED:
            wanted.append(("templates", template_id, source_hash("templates", template_id), job))
    wanted.append(("formats", "all", source_hash("templates", FORMAT_TEMPLATE), None))
    for row in styles.library():
        if row["implementations"]:
            wanted.append(("styles", row["id"], source_hash("styles", row["id"]), row))
    for entry in library(level="code"):
        for recipe_id in entry.get("recipes", []):
            wanted.append(("recipes", recipe_id, source_hash("recipes", recipe_id), recipe_id))
    return wanted


def load_manifest() -> dict:
    path = PREVIEW_ROOT / MANIFEST_NAME
    manifest = read_json(path) if path.is_file() else {}
    for kind in LONG_SIDE:
        manifest.setdefault(kind, {})
    return manifest


def stale(manifest: dict) -> list[tuple[str, str, str, object]]:
    out = []
    for kind, name, digest, argument in plan():
        entry = manifest[kind].get("16x9" if kind == "formats" else name)
        if (not entry or entry.get("source_sha256") != digest
                or not (PREVIEW_ROOT / entry.get("poster", "missing")).is_file()):
            out.append((kind, name, digest, argument))
    return out


def save(manifest: dict) -> None:
    PREVIEW_ROOT.mkdir(parents=True, exist_ok=True)
    ordered = {kind: dict(sorted(manifest[kind].items())) for kind in sorted(LONG_SIDE)}
    (PREVIEW_ROOT / MANIFEST_NAME).write_text(json.dumps(ordered, indent=1, sort_keys=True) + "\n",
                                              encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--only", choices=sorted(LONG_SIDE))
    parser.add_argument("--match", help="Only names containing this text")
    parser.add_argument("--force", action="store_true", help="Render even if unchanged")
    parser.add_argument("--check", action="store_true", help="List missing or stale previews and exit")
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--work", type=Path, default=Path(tempfile.gettempdir()) / "videogenome-studio-media")
    args = parser.parse_args(argv)

    manifest = load_manifest()
    todo = plan() if args.force else stale(manifest)
    todo = [t for t in todo if (not args.only or t[0] == args.only) and (not args.match or args.match in t[1])]
    if args.check:
        for kind, name, *_ in todo:
            print(f"stale    {kind}/{name}")
        print(f"{len(todo)} preview(s) missing or stale")
        return 1 if todo else 0

    args.work.mkdir(parents=True, exist_ok=True)

    def one(item: tuple[str, str, str, object]) -> tuple[str, str, object]:
        kind, name, digest, argument = item
        try:
            if kind == "templates":
                result: object = build_template(name, argument, args.work) | {"source_sha256": digest}
            elif kind == "formats":
                result = {k: v | {"source_sha256": digest} for k, v in build_formats(args.work).items()}
            elif kind == "styles":
                result = build_style(argument) | {"source_sha256": digest}
            else:
                result = build_recipe(name) | {"source_sha256": digest}
        except LookupError as exc:
            print(f"skipped  {kind}/{name}: {exc}", flush=True)
            return kind, name, None
        except Exception as exc:  # noqa: BLE001 - report every failure, keep rendering the rest
            print(f"FAILED   {kind}/{name}: {exc}", flush=True)
            return kind, name, exc
        print(f"rendered {kind}/{name}", flush=True)
        return kind, name, result

    failures = 0
    with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        for kind, name, result in pool.map(one, todo):
            if isinstance(result, Exception):
                failures += 1
            elif result is not None:
                if kind == "formats":
                    manifest[kind] = result
                else:
                    manifest[kind][name] = result
                save(manifest)
    total = sum(p.stat().st_size for p in PREVIEW_ROOT.rglob("*") if p.is_file())
    print(f"previews/: {total / 1e6:.1f} MB, {failures} failure(s)")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
