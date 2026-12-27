"""Run the test suite in parallel processes, optionally as one part of several machines.

    python -m tools.run_tests                      # everything, on this machine
    python -m tools.run_tests --part 2/4 --jobs 4  # what one of four CI runners does

Each test class runs in its own process. Tests marked ``tests.sharing.splits``
loop over the whole library, so they run as several processes with a share of
the items each. ``python -m unittest discover -s tests`` still runs the same
tests one after another.
"""
from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
import time
import unittest
from concurrent.futures import ThreadPoolExecutor, as_completed

from tests.sharing import SHARE_ENV
from videogenome.compiler import ROOT

# Seconds on a CI runner with four processes at once, only to balance the work. Anything unlisted is quick.
SECONDS = {
    "LayoutCheckTests.test_every_template_format_fits_its_sample_and_examples": 540,
    "SceneSmokeTests.test_every_scene_recipe_renders_a_still_in_two_formats": 420,
    "StyleSceneTests.test_every_style_template_fits_its_longest_copy_in_every_format": 360,
    "StyleSceneTests.test_every_story_look_repeats_exactly": 300,
    "StyleSceneTests.test_style_stills_repeat_exactly": 200,
    "ProductRenderTests": 127, "FormatJobTests": 78, "StyleSceneTests": 77, "ProduceTests": 54,
    "RecipeRenderTests": 40, "StyleRegistryTests": 31, "StagingTests": 28, "ComposeTests": 28,
    "MixAndPictureTests": 28, "StudioBrowserTests": 27, "FFmpegIntegrationTests": 21, "ComicSceneTests": 11,
}


def _cases(suite: unittest.TestSuite):
    for item in suite:
        if isinstance(item, unittest.TestSuite):
            yield from _cases(item)
        else:
            yield item


def units(skip: tuple[str, ...] = ()) -> list[tuple[float, list[str], str]]:
    """``(estimated seconds, test ids, share)`` for every process to start."""
    modules = [f"tests.{path.stem}" for path in sorted((ROOT / "tests").glob("test_*.py"))]
    suite = unittest.defaultTestLoader.loadTestsFromNames([m for m in modules if m not in skip])
    classes: dict[str, list[str]] = {}
    found = []
    for case in _cases(suite):
        name = case.id()
        if name.startswith("unittest.loader._FailedTest"):
            raise SystemExit(f"Cannot import a test module: {name}\n{getattr(case, '_exception', '')}")
        owner, _, method = name.rpartition(".")
        parts = getattr(getattr(type(case), method), "splits", 1)
        if parts > 1:
            seconds = SECONDS.get(f"{type(case).__name__}.{method}", 60)
            found += [(seconds / parts, [name], f"{index}/{parts}") for index in range(parts)]
        else:
            classes.setdefault(owner, []).append(name)
    found += [(SECONDS.get(owner.rpartition(".")[2], 1), names, "0/1") for owner, names in classes.items()]
    return sorted(found, key=lambda unit: (-unit[0], unit[1], unit[2]))


def part(work: list, index: int, parts: int) -> list:
    """The share of one machine, longest work first, always added to the least loaded one."""
    loads, bins = [0.0] * parts, [[] for _ in range(parts)]
    for unit in work:
        lightest = loads.index(min(loads))
        loads[lightest] += unit[0]
        bins[lightest].append(unit)
    return bins[index]


def _run(unit: tuple[float, list[str], str]) -> tuple[int, int, float, str]:
    _, names, share = unit
    started = time.monotonic()
    done = subprocess.run([sys.executable, "-m", "unittest", "-v", *names], cwd=ROOT, text=True,
                          env={**os.environ, SHARE_ENV: share}, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    ran = re.search(r"^Ran (\d+) tests? in", done.stdout, re.M)
    count = int(ran[1]) if ran else 0
    return (done.returncode or int(count != len(names))), count, time.monotonic() - started, done.stdout


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--part", default="1/1", help="Which part of how many machines, e.g. 2/4")
    parser.add_argument("--jobs", type=int, default=min(4, os.cpu_count() or 1), help="Processes at once")
    parser.add_argument("--skip", action="append", default=[], help="Module to leave out, e.g. tests.test_studio_ui")
    args = parser.parse_args(argv)
    match = re.fullmatch(r"(\d+)/(\d+)", args.part)
    if not match or not 1 <= int(match[1]) <= int(match[2]) or args.jobs < 1:
        parser.error("--part must look like 2/4 and --jobs must be at least 1")
    work = part(units(tuple(args.skip)), int(match[1]) - 1, int(match[2]))
    started, failed, total = time.monotonic(), [], 0
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        for future in as_completed(futures := {pool.submit(_run, unit): unit for unit in work}):
            _, names, share = futures[future]
            code, count, seconds, output = future.result()
            total += count
            label = (names[0] if share != "0/1" else names[0].rpartition(".")[0]) + ("" if share == "0/1" else f" [{share}]")
            skipped = len(re.findall(r"\.\.\. skipped", output))
            print(f"{'FAIL' if code else 'ok':4} {seconds:6.1f}s {count:4} {label}"
                  + (f" ({skipped} skipped)" if skipped else ""), flush=True)
            if code:
                failed.append(label)
                print(output, flush=True)
    print(f"Ran {total} tests in {len(work)} processes in {time.monotonic() - started:.0f}s"
          + (f"; FAILED: {', '.join(failed)}" if failed else "; all passed"))
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
