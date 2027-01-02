"""Looping GIF copies of finished videos, for places that do not play MP4.

A GIF is a lossy preview (256 colours, no sound); the MP4 and its receipt stay
the master. Fine film or paper grain is smoothed first, because GIF cannot
compress it; the palette is built from the whole clip and the dither pattern is
fixed, so still areas do not shimmer. Size grows with length and with a moving
camera: pick a short window for sharing.
"""
from __future__ import annotations

import subprocess
import tempfile
from pathlib import Path

from videogenome.compiler import ProductionError

MAX_SECONDS = 30.0


def export_gif(video: Path, output: Path, *, width: int = 480, fps: int = 12, start: float = 0.0,
               seconds: float | None = None) -> dict:
    """Encode ``video`` (or a window of it) as a looping GIF and report what was written."""
    from videogenome.render import probe
    if not 120 <= width <= 960 or not 5 <= fps <= 25:
        raise ProductionError("GIF width must be 120-960 pixels and fps 5-25")
    if start < 0 or (seconds is not None and not 0 < seconds <= MAX_SECONDS):
        raise ProductionError(f"GIF start must be at least 0 and seconds at most {MAX_SECONDS:g}")
    video, output = Path(video), Path(output)
    if not video.is_file():
        raise ProductionError(f"No video at {video}")
    if output.suffix.lower() != ".gif":
        raise ProductionError("Output must end in .gif")
    destination = output.resolve()
    if video.resolve() == destination:
        raise ProductionError("GIF output must not overwrite the source video")
    duration = float(probe(video)["format"]["duration"])
    if start >= duration:
        raise ProductionError(f"GIF start {start:g}s is past the end of the {duration:.2f}s video")
    length = min(seconds or MAX_SECONDS, duration - start)
    filters = (f"fps={fps},scale='min({width},iw)':-2:flags=lanczos,hqdn3d=6:4:8:6,split[a][b];"
               "[a]palettegen=max_colors=192:stats_mode=diff[p];"
               "[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle")
    output.parent.mkdir(parents=True, exist_ok=True)
    # FFmpeg can leave a partial file even when encoding fails. Keep that file
    # beside the destination until the encode succeeds, then replace atomically.
    with tempfile.TemporaryDirectory(dir=destination.parent) as directory:
        pending = Path(directory) / "clip.gif"
        done = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-ss", f"{start:.3f}",
                               "-t", f"{length:.3f}", "-i", str(video.resolve()), "-vf", filters, "-an", "-loop", "0",
                               str(pending.resolve())], capture_output=True, text=True, check=False)
        if done.returncode or not pending.is_file() or not pending.stat().st_size:
            raise ProductionError(f"FFmpeg could not write the GIF: {done.stderr.strip()[-600:]}")
        pending.replace(destination)
    return {"output": str(output), "bytes": output.stat().st_size, "seconds": round(length, 2), "fps": fps,
            "truncated": seconds is None and duration - start > MAX_SECONDS}
