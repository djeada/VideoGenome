"""Shot lists for ``scene.directed-film``: when things happen, so templates can cue sound.

The browser engine (``recipes/_lib/vg-film``) and this module compute the same
times from the same shot list: every cut, and the beats inside a shot (the
camera crossing over, a number landing, a claim struck out, a stop reached, a
bar slammed down). They depend on the shots' lengths only, never on the look,
so one set of cues fits every look a template offers.
"""
from __future__ import annotations


def _clamp(value: float, low: float, high: float) -> float:
    return min(high, max(low, value))


def plan(shots: list[dict], duration: float) -> list[tuple[float, float]]:
    """Start and end of every shot: its share of the whole duration."""
    total, at, out = sum(shot["seconds"] for shot in shots), 0.0, []
    for shot in shots:
        start = at / total * duration
        at += shot["seconds"]
        out.append((start, at / total * duration))
    return out


def cues(shots: list[dict], duration: float) -> list[dict]:
    """``{"shot", "what", "at"}`` for each moment worth a sound, in seconds from the start."""
    out = []
    for index, (shot, (start, end)) in enumerate(zip(shots, plan(shots, duration))):
        on, moments = end - start, []
        if index:
            moments.append(("cut", 0.0))
        items = len(shot.get("items", []))
        if shot["kind"] == "versus":
            moments.append(("cross", (on - _clamp(on * 0.3, 1.0, 2.0)) / 2))
        elif shot["kind"] == "number":
            moments.append(("land", _clamp(on * 0.42, 1.0, 2.4)))
        elif shot["kind"] == "correction":
            moments.append(("strike", on * 0.34))
        elif shot["kind"] == "journey":
            moments += [("stop", k * (on - _clamp(on * 0.24, 1.2, 2.2)) / items) for k in range(1, items)]
        elif shot["kind"] == "stack":
            first = 1 if shot.get("text") else 0
            each = (on - _clamp(on * 0.24, 0.9, 1.8)) / (items + first)
            moments += [("bar", (k + first) * each) for k in range(items) if k + first]
        out += [{"shot": index, "what": what, "at": round(start + at, 3)} for what, at in moments]
    return out
