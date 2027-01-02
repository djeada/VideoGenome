"""Supply a template's voice slots from one recording, read with a pause between paragraphs.

A narrator reads every line in order, pausing between them. The recording is
split at those pauses into one clip per voice slot (the template's speech
inputs, in the order their narration tracks play). Every clip gets the same gain,
so the reading keeps its own dynamics but sits at the level the template's mix
was tuned for. Each clip is recorded in the job as an owned asset, with the
rights the person declares, and padded with silence to its track's length. Nothing is re-timed or synthesised, and a reading
that runs longer than its track is refused, not cut.
"""
from __future__ import annotations

import json
import os
import re
import subprocess
from pathlib import Path

from videogenome.compiler import ProductionError, read_json, resolve_template

# Speech providers read at about -26 LUFS; narration gains in the templates are tuned for that level.
SPEECH_LUFS = -26.0
PEAK_CEILING_DB = -1.5
LEAD, TAIL = 0.06, 0.2          # seconds kept before and after each paragraph
FADE_IN, FADE_OUT = 0.01, 0.08


def voice_slots(blueprint: dict) -> list[tuple[str, int]]:
    """(input, frames its track holds) for each speech input, in the order the narration plays."""
    speech = {name for name, spec in blueprint.get("inputs", {}).items()
              if spec.get("type") == "audio" and spec.get("produce", {}).get("capability") == "speech"}
    tracks = sorted((t for t in (blueprint.get("timeline") or {}).get("audio_tracks", []) if t["input_ref"] in speech),
                    key=lambda t: t["start_frame"])
    slots: dict[str, int] = {}
    for track in tracks:
        slots.setdefault(track["input_ref"], track["duration_frames"])
    missing = sorted(speech - slots.keys())
    if missing:
        raise ProductionError(f"Voice inputs with no narration track: {', '.join(missing)}")
    return list(slots.items())


def _ffmpeg(*args: str) -> str:
    completed = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *args], capture_output=True, text=True,
                               check=False)
    if completed.returncode:
        raise ProductionError(f"FFmpeg failed: {completed.stderr[-400:]}")
    return completed.stderr


def find_paragraphs(recording: Path, noise_db: float = -40.0, min_gap: float = 1.0,
                    min_speech: float = 0.3) -> list[tuple[float, float]]:
    """Spans of sound separated by at least ``min_gap`` seconds below ``noise_db`` dBFS."""
    log = _ffmpeg("-i", str(recording), "-af", f"silencedetect=noise={noise_db}dB:d={min_gap}", "-f", "null", "-")
    found = re.search(r"Duration:\s*(\d+):(\d+):([\d.]+)", log)
    if not found:
        raise ProductionError(f"Cannot read the length of {recording.name}")
    hours, minutes, seconds = found.groups()
    length = int(hours) * 3600 + int(minutes) * 60 + float(seconds)
    starts = [float(v) for v in re.findall(r"silence_start:\s*(-?[\d.]+)", log)]
    ends = [float(v) for v in re.findall(r"silence_end:\s*([\d.]+)", log)]
    spans, cursor = [], 0.0
    for index, start in enumerate(starts):
        spans.append((cursor, max(0.0, start)))
        cursor = ends[index] if index < len(ends) else length
    spans.append((cursor, length))
    return [(a, b) for a, b in spans if b - a >= min_speech]


def _level(recording: Path) -> tuple[float, float]:
    """Integrated loudness (LUFS, silence gated out) and true peak (dBTP) of the whole reading."""
    log = _ffmpeg("-i", str(recording), "-af", "ebur128=peak=true", "-f", "null", "-")
    summary = log[log.rfind("Summary:"):]
    loudness = re.search(r"I:\s*(-?[\d.]+|-inf) LUFS", summary)
    peak = re.search(r"Peak:\s*(-?[\d.]+|-inf) dBFS", summary)
    if not loudness or loudness.group(1) == "-inf":
        raise ProductionError("The recording is silent")
    return float(loudness.group(1)), float(peak.group(1)) if peak and peak.group(1) != "-inf" else -90.0


def split(recording: Path, job_path: Path, *, speaker: str, license: str, evidence: str,
          consent: str | None = None, out_dir: Path | None = None, noise_db: float = -40.0,
          min_gap: float = 1.0, template_dirs: list[Path] | tuple = ()) -> list[dict]:
    """Write one clip per voice slot and bind them in the job. Returns what went where."""
    if not recording.is_file():
        raise ProductionError(f"No such recording: {recording}")
    for name, value in (("speaker", speaker), ("license", license), ("evidence", evidence)):
        if len(value.strip()) < 3:
            raise ProductionError(f"State the recording's {name} (at least 3 characters)")
    job = read_json(job_path)
    job_dir = job_path.resolve().parent
    blueprint = read_json(resolve_template(str(job.get("template", "")), job_dir, template_dirs))
    fps = blueprint["output"]["fps"]
    slots = voice_slots(blueprint)
    if not slots:
        raise ProductionError(f"{job['template']} has no voice slots")
    out_dir = (out_dir or job_dir / "narration").resolve()
    if not out_dir.is_relative_to(job_dir):
        raise ProductionError("Write the clips inside the job's directory, where its assets must live")
    paragraphs = find_paragraphs(recording, noise_db, min_gap)
    if len(paragraphs) != len(slots):
        heard = ", ".join(f"{a:.1f}-{b:.1f}s" for a, b in paragraphs)
        raise ProductionError(
            f"Heard {len(paragraphs)} paragraphs ({heard}); {job['template']} has {len(slots)} voice slots "
            f"({', '.join(name for name, _ in slots)}). Pause longer between paragraphs, or change "
            f"--noise-db / --min-gap")
    loudness, peak = _level(recording)
    gain = min(SPEECH_LUFS - loudness, PEAK_CEILING_DB - peak)
    too_long = [f"{name} runs {b - a:.2f}s, its track holds {frames / fps:.2f}s"
                for (name, frames), (a, b) in zip(slots, paragraphs) if b - a > frames / fps]
    if too_long:
        raise ProductionError("Read faster or shorten the line: " + "; ".join(too_long))
    out_dir.mkdir(parents=True, exist_ok=True)
    assets = job.setdefault("assets", {})
    inputs = job.setdefault("inputs", {})
    rows = []
    for index, ((name, frames), (a, b)) in enumerate(zip(slots, paragraphs), 1):
        track_length = frames / fps
        # Spend any spare time on padding only after the whole paragraph fits.
        # Share each detected pause between its neighbours. With a short
        # --min-gap, the full lead or tail could reach into another paragraph.
        previous_end = paragraphs[index - 2][1] if index > 1 else None
        next_start = paragraphs[index][0] if index < len(paragraphs) else None
        earliest = (previous_end + a) / 2 if previous_end is not None else 0.0
        latest = (b + next_start) / 2 if next_start is not None else b + TAIL
        start = max(earliest, a - LEAD, b - track_length)
        length = min(b + TAIL - start, latest - start, track_length)
        lead = min(FADE_IN, a - start)
        tail = min(FADE_OUT, max(0.0, start + length - b))
        filters = ["aresample=48000", f"volume={gain:.2f}dB"]
        if lead >= 0.001:
            filters.append(f"afade=t=in:d={lead:.3f}")
        if tail >= 0.001:
            filters.append(f"afade=t=out:st={length - tail:.3f}:d={tail:.3f}")
        filters.extend(("apad", f"atrim=end_sample={round(track_length * 48000)}"))
        clip = out_dir / f"{name}.wav"
        _ffmpeg("-y", "-loglevel", "error", "-ss", f"{start:.3f}", "-t", f"{length:.3f}", "-i", str(recording),
                "-af", ",".join(filters), "-ac", "2", "-c:a", "pcm_s24le", str(clip))
        asset = f"{name}_recording"
        rights = {"cleared": True, "license": license, "evidence": evidence}
        if consent:
            rights["consent"] = consent
        assets[asset] = {
            "kind": "audio", "path": Path(os.path.relpath(clip, job_dir)).as_posix(),
            "origin": {"type": "owned", "description":
                       f"{speaker} reading paragraph {index} of {recording.name} ({a:.2f}-{b:.2f} s), "
                       f"gain {gain:+.1f} dB"},
            "rights": rights}
        inputs[name] = asset
        rows.append({"input": name, "asset": asset, "from": round(a, 2), "to": round(b, 2),
                     "seconds": round(length, 2), "holds": round(frames / fps, 2)})
    job_path.write_text(json.dumps(job, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return rows
