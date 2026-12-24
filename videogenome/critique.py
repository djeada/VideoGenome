"""Measure the habits that make a video feel like a slideshow, and say where.

The numbers come from small grey copies of the decoded frames (96 px on the
long side, ten a second), so they describe the finished file, whatever made it:
how much of the frame carries anything, how long nothing moves, how often the
picture is recomposed and whether every moment is laid out the same way.

They are **advice, never a verdict**. A calm title, a slide deck or a locked-off
interview trips them on purpose, and a video can avoid every one and still be
poor. Nothing here judges taste, story or truth, and no gate fails because of a
finding unless a template author attached a check to the metric.
"""
from __future__ import annotations

import subprocess
from pathlib import Path

from videogenome.compiler import ProductionError
from videogenome.plugins import Analyzer

RATE = 10            # frames a second that are looked at
LONG_SIDE = 96       # pixels; a cell of the 16-part grid is 6 px
CELL = 6
DETAIL = 18          # luma range inside a cell that counts as "something is there"
SUBJECT = 0.5        # share of the frame's strongest detail that counts as its subject
CHANGED = 10         # luma difference that counts as a changed pixel
STILL_SHARE = 0.0015  # below this share of changed pixels, nothing visibly moved
CUT_SHARE = 0.42     # above this share between two samples, the picture was replaced
METRICS = frozenset({"mean_occupied_share", "still_share", "longest_still_seconds", "recompositions",
                     "longest_take_seconds", "layout_variety"})


def _size(path: Path) -> tuple[int, int]:
    done = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                           "-of", "csv=p=0:s=x", str(path)], capture_output=True, text=True, check=False)
    try:
        width, height = (int(v) for v in done.stdout.strip().splitlines()[0].split("x")[:2])
    except (IndexError, ValueError) as exc:
        raise ProductionError(f"{path} has no readable video stream") from exc
    scale = LONG_SIDE / max(width, height)
    return tuple(max(CELL, round(side * scale / CELL) * CELL) for side in (width, height))  # type: ignore[return-value]


def _frames(path: Path) -> tuple[int, int, list[bytes]]:
    width, height = _size(path)
    done = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", str(path), "-an", "-vf",
                           f"fps={RATE},scale={width}:{height}:flags=area,format=gray", "-f", "rawvideo", "-"],
                          capture_output=True, check=False)
    if done.returncode:
        raise ProductionError(f"Cannot read {path}: {done.stderr.decode(errors='replace')[-400:]}")
    size = width * height
    return width, height, [done.stdout[i:i + size] for i in range(0, len(done.stdout) - size + 1, size)]


def _cells(frame: bytes, width: int, height: int) -> tuple[frozenset[int], frozenset[int]]:
    """Grid cells that hold visible detail (type, edges, texture) and, of those, the frame's strongest:
    where its subject sits, as opposed to a patterned ground or a soft glow."""
    spans = {}
    for top in range(0, height, CELL):
        for left in range(0, width, CELL):
            rows = [frame[(top + y) * width + left:(top + y) * width + left + CELL] for y in range(CELL)]
            spans[top * width + left] = max(map(max, rows)) - min(map(min, rows))
    strong = max(DETAIL, max(spans.values()) * SUBJECT)
    return (frozenset(cell for cell, span in spans.items() if span >= DETAIL),
            frozenset(cell for cell, span in spans.items() if span >= strong))


def _changed(before: bytes, after: bytes) -> float:
    return sum(abs(a - b) > CHANGED for a, b in zip(before, after)) / len(after)


def measure(path: Path) -> dict:
    """The metrics of one video file, plus where its longest still stretch starts."""
    width, height, frames = _frames(path)
    if len(frames) < 2:
        raise ProductionError(f"{path} is too short to critique")
    grid = (width // CELL) * (height // CELL)
    cells = [_cells(frame, width, height) for frame in frames]
    occupied, subject = [c[0] for c in cells], [c[1] for c in cells]
    moved = [_changed(a, b) for a, b in zip(frames, frames[1:])]

    still = longest = run = 0
    longest_at = 0
    for index, share in enumerate(moved):
        run = run + 1 if share < STILL_SHARE else 0
        still += run > 0
        if run > longest:
            longest, longest_at = run, index - run + 1

    # A recomposition is a cut or a move that replaced most of the picture within half a second.
    marks, last = [], -RATE
    for index in range(len(frames)):
        earlier = max(0, index - RATE // 2)
        if index - last >= RATE and index > earlier and _changed(frames[earlier], frames[index]) > CUT_SHARE:
            marks.append(index)
            last = index
    edges = [0, *marks, len(frames)]

    # Layout variety: how little the subject's cells coincide between moments at least two seconds apart.
    samples = [found for found in subject[RATE // 2::RATE] if found]
    pairs = [(a, b) for i, a in enumerate(samples) for b in samples[i + 2:]]
    overlap = sum(len(a & b) / len(a | b) for a, b in pairs) / len(pairs) if pairs else 1.0
    return {
        "metrics": {
            "mean_occupied_share": round(sum(map(len, occupied)) / len(occupied) / grid, 3),
            "still_share": round(still / len(moved), 3),
            "longest_still_seconds": round(longest / RATE, 1),
            "recompositions": len(marks),
            "longest_take_seconds": round(max(b - a for a, b in zip(edges, edges[1:])) / RATE, 1),
            "layout_variety": round(1 - overlap, 3),
        },
        "duration_seconds": round(len(frames) / RATE, 1),
        "longest_still_at": round(longest_at / RATE, 1),
        "recomposed_at": [round(mark / RATE, 1) for mark in marks],
    }


def findings(report: dict) -> list[dict]:
    """What a director would ask about, each with its evidence. An empty list is not praise."""
    m, seconds = report["metrics"], report["duration_seconds"]
    out = []

    def note(code: str, problem: str, suggestion: str) -> None:
        out.append({"id": code, "problem": problem, "suggestion": suggestion})

    if m["mean_occupied_share"] < 0.16:
        note("empty_frame", f"On average only {m['mean_occupied_share']:.0%} of the frame carries anything.",
             "Set the subject larger, bring the camera in, or give the background something to say.")
    if m["longest_still_seconds"] >= 2.5:
        note("dead_hold", f"Nothing moves for {m['longest_still_seconds']:.1f} s from {report['longest_still_at']:.1f} s.",
             "Shorten the hold or keep one quiet move alive (a slow push, a light sweep, a breathing accent).")
    if seconds >= 10 and m["longest_take_seconds"] > max(9.0, seconds * 0.6):
        note("one_take", f"The picture is not recomposed for {m['longest_take_seconds']:.1f} s of {seconds:.1f} s.",
             "Change shot size or place with the story: go in for a detail, pull back for the whole.")
    if seconds >= 10 and m["layout_variety"] < 0.45:
        note("same_layout", f"Moments seconds apart use the same parts of the frame (variety {m['layout_variety']:.2f}).",
             "Stage each beat differently instead of swapping the words in one layout.")
    return out


def critique(path: Path) -> dict:
    report = measure(path)
    return {**report, "findings": findings(report),
            "caveat": "Measured from small grey frames. Advice for a reviewer, not a judgement of quality."}


# ---- a declared shot plan (scene.directed-film) ------------------------------------------------------------
def plan_findings(shots: list[dict]) -> list[dict]:
    """Structural habits visible in a film's shot list before anything is rendered."""
    out = []

    def note(code: str, problem: str, suggestion: str) -> None:
        out.append({"id": code, "problem": problem, "suggestion": suggestion})

    kinds = [shot.get("kind") for shot in shots]
    for index in range(2, len(kinds)):
        if kinds[index] == kinds[index - 1] == kinds[index - 2]:
            note("same_staging", f"Shots {index - 1} to {index + 1} are all staged as {kinds[index]!r}.",
                 "Break the run with another kind of shot.")
            break
    cuts = [shot.get("transition", "look") for shot in shots[1:]]   # "look" already alternates by itself
    if len(cuts) >= 4 and len(set(cuts)) == 1 and cuts[0] not in ("cut", "look"):
        note("same_transition", f"Every shot changes with {cuts[0]!r}.",
             "Keep that move for the moment that matters and cut elsewhere.")
    if len(shots) >= 4 and "signoff" in kinds[:-1]:
        note("early_signoff", "The sign-off is not the last shot.", "Move it to the end.")
    return out


class PictureAnalyzer(Analyzer):
    """Slideshow habits (occupied frame, stillness, recomposition, layout variety) for receipts and gates."""

    summary = "Frame occupancy, stillness and recomposition, measured from decoded frames (advisory)"
    metrics = METRICS

    def measure(self, output: Path, plan: dict) -> dict:
        report = critique(output)
        return {"metrics": report["metrics"], "not_applicable": {},
                "details": {"critique": {k: report[k] for k in ("findings", "recomposed_at", "caveat")}}}
