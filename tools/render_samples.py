"""Render every code-animated sample job end to end, several at once.

    python -m tools.render_samples -o out/samples                              # quick drafts, main format
    python -m tools.render_samples -o out/full --pipeline procedural --format all  # every frame, every format

CI drafts them all on every push (the ``procedural-draft`` pipeline). The full
set takes the better part of an hour on six runners, so it runs on request:
the "Render full samples" workflow.
"""
from __future__ import annotations

import argparse
import os
import re
import shutil
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from tools.run_tests import part
from videogenome.compiler import ROOT, find_template, read_json

# Time follows the length of the programme, measured on CI. The cutaway counts double because its one long
# process outlasts everything else, so its runner should have little more to do.
FRAME_COST = {"scene.cutaway-explainer": 2, "scene.cinematic-3d": 2.6, "scene.product-3d": 1.7, "scene.lowpoly-world": 1.4,
              "scene.kinetic-type": 0.7, "scene.event-countdown": 0.6, "scene.title-sting": 0.6}


def samples() -> list[tuple[float, Path, str]]:
    """``(relative cost, job, recipe)`` for each sample job that draws a scene, longest first."""
    found = []
    for job in sorted((ROOT / "examples").glob("*/job.json")):
        blueprint = read_json(find_template(read_json(job)["template"], []))
        recipes = [spec["produce"]["request"].get("recipe", "") for spec in blueprint["inputs"].values()
                   if "request" in spec.get("produce", {})]
        scene = next((r for r in recipes if r.startswith("scene.")), None)
        if scene:
            frames = sum(s["duration_frames"] for s in blueprint["scenes"])
            found.append((frames * FRAME_COST.get(scene, 1), job, scene))
    return sorted(found, key=lambda item: (-item[0], item[1]))


def _render(job: Path, output: Path, pipeline: str, formats: list[str]) -> tuple[int, float, str]:
    folder = output / job.parent.name
    folder.mkdir(parents=True, exist_ok=True)
    shutil.copy(job, folder / "job.json")
    command = [sys.executable, "-m", "videogenome", "make", str(folder / "job.json"), "--pipeline", pipeline,
               "-o", str(folder / "scene.mp4"), "--receipt", str(folder / "receipt.json")]
    for name in formats:
        command += ["--format", name]
    started = time.monotonic()
    done = subprocess.run(command, cwd=ROOT, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    return done.returncode, time.monotonic() - started, done.stdout


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("-o", "--output", type=Path, required=True, help="Folder for one directory per sample")
    parser.add_argument("--pipeline", default="procedural-draft")
    parser.add_argument("--format", action="append", default=[], help="Delivery format, or all (default: the main one)")
    parser.add_argument("--part", default="1/1", help="Which part of how many machines, e.g. 2/3")
    parser.add_argument("--jobs", type=int, default=min(4, os.cpu_count() or 1), help="Renders at once")
    parser.add_argument("--only", action="append", default=[], help="Sample directory name (repeatable)")
    args = parser.parse_args(argv)
    match = re.fullmatch(r"(\d+)/(\d+)", args.part)
    if not match or not 1 <= int(match[1]) <= int(match[2]) or args.jobs < 1:
        parser.error("--part must look like 2/3 and --jobs must be at least 1")
    work = [item for item in samples() if not args.only or item[1].parent.name in args.only]
    if missing := set(args.only) - {item[1].parent.name for item in work}:
        parser.error(f"no scene sample named {', '.join(sorted(missing))}")
    work, output = part(work, int(match[1]) - 1, int(match[2])), args.output.resolve()
    failed, started = [], time.monotonic()
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        futures = {pool.submit(_render, job, output, args.pipeline, args.format): (job.parent.name, scene)
                   for _, job, scene in work}
        for future in as_completed(futures):
            name, scene = futures[future]
            code, seconds, log = future.result()
            print(f"{'FAIL' if code else 'ok':4} {seconds:6.1f}s {name} ({scene})", flush=True)
            if code:
                failed.append(name)
                print(log, flush=True)
    print(f"Rendered {len(work) - len(failed)} of {len(work)} samples in {time.monotonic() - started:.0f}s"
          + (f"; FAILED: {', '.join(failed)}" if failed else ""))
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
