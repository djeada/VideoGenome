"""Story arcs: the shape of a story, independent of look, renderer and delivery.

An arc lives in ``arcs/<id>.json``. It gives typed beats, each with a job and a
share of the running time, says what it suits and what the brief must supply,
and names the templates that already tell it. ``skeleton`` turns an arc into a
shot list for ``scene.directed-film``, so a new film starts from a story and
not from a layout. Arcs are starting points: none is measured to hold viewers.
"""
from __future__ import annotations

import json
import math
import re
from pathlib import Path

from jsonschema import Draft202012Validator

from videogenome.compiler import ProductionError
from videogenome.resources import DATA_ROOT, SCHEMAS

ARC_SCHEMA = SCHEMAS / "arc.schema.json"
ARCS = DATA_ROOT / "arcs"

# How a film may open and end. Each hook says what the brief has to contain for it to be honest.
HOOKS = {
    "mistake_callout": "Name a mistake people make. Needs: the mistake, from the brief.",
    "pain_point": "Say the annoyance out loud. Needs: a problem the brief describes.",
    "surprising_stat": "Open on a number. Needs: the number and its source.",
    "direct_question": "Ask what the film answers. Needs: the answer.",
    "urgent_warning": "Warn, then help. Needs: a real, stated risk; never invent urgency.",
    "secret_reveal": "Show what is usually hidden. Needs: something that is in fact little known.",
    "experiment_story": "Say what was tried. Needs: something that was in fact done, or a clear fiction.",
    "pattern_interrupt": "Start in the middle of an action or on an unexpected image. Needs: a link to the subject.",
    "outcome_tease": "Show the result first. Needs: a result the brief states.",
}
ENDINGS = {
    "hard_cut": "Stop on the payoff.",
    "quick_cta": "One short request, then out.",
    "loop_close": "End on a picture or line that leads back to the first.",
}


def _key(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", name.casefold())


def discover(root: Path = ARCS) -> dict[str, dict]:
    validator = Draft202012Validator(json.loads(ARC_SCHEMA.read_text(encoding="utf-8")))
    found: dict[str, dict] = {}
    names: dict[str, str] = {}
    for path in sorted(root.glob("*.json")):
        try:
            arc = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            raise ProductionError(f"Cannot read {path}: {exc}") from exc
        problems = [f"/{'/'.join(map(str, e.absolute_path))}: {e.message}" for e in validator.iter_errors(arc)]
        if not problems:
            if path.stem != arc["id"]:
                problems.append(f"file name {path.name!r} must match id {arc['id']!r}")
            if abs(sum(beat["share"] for beat in arc["beats"]) - 1) > 0.005:
                problems.append("the beats' shares must add up to 1")
            for name in (arc["id"], arc["title"], *arc["aliases"]):
                if names.setdefault(_key(name), arc["id"]) != arc["id"]:
                    problems.append(f"name {name!r} also belongs to {names[_key(name)]!r}")
        if problems:
            raise ProductionError(f"Invalid arc {path}: {'; '.join(problems)}")
        found[arc["id"]] = arc
    return found


def get(name: str) -> dict:
    """Find an arc by id, title or alias ("pas", "listicle")."""
    for arc in discover().values():
        if _key(name) in map(_key, (arc["id"], arc["title"], *arc["aliases"])):
            return arc
    raise ProductionError(f"Unknown story arc {name!r}; run `videogenome arcs`")


def library_errors() -> dict[str, list[str]]:
    """Every template an arc names must exist."""
    from videogenome.catalog import discover as templates
    known = {entry["id"] for entry in templates()}
    return {str(ARCS / f"{arc['id']}.json"): [f"unknown template {t!r}" for t in arc["templates"] if t not in known]
            for arc in discover().values()}


def detail(name: str) -> dict:
    arc = get(name)
    return {**arc, "level": "template" if arc["templates"] else "code",
            "hooks": {hook: HOOKS[hook] for hook in arc["hooks"]},
            "endings": {ending: ENDINGS[ending] for ending in arc["endings"]}}


def library() -> list[dict]:
    return [{"id": arc["id"], "title": arc["title"], "summary": arc["summary"],
             "level": "template" if arc["templates"] else "code",
             "beats": [beat["role"] for beat in arc["beats"]], "suits": arc["suits"], "cta": arc["cta"],
             "templates": arc["templates"]} for arc in discover().values()]


# What each staging needs before it can be drawn; the words say what to write there.
_FIELDS: dict[str, dict] = {
    "statement": {"text": "WRITE the line"},
    "question": {"text": "WRITE the question?"},
    "object": {"object": "bulb", "text": "NAME the thing", "detail": "WRITE one line about it"},
    "number": {"value": 0, "text": "COPY the number's label", "detail": "COPY the source"},
    "versus": {"left_tag": "Before", "left": "WRITE one side", "right_tag": "After", "right": "WRITE the other side"},
    "journey": {"items": [{"label": f"STOP {n}", "detail": "WRITE one line"} for n in (1, 2, 3)]},
    "stack": {"items": [{"label": f"ITEM {n}"} for n in (1, 2, 3)]},
    "correction": {"left_tag": "Myth", "left": "WRITE the claim", "right_tag": "Fact", "right": "WRITE the fact"},
    "signoff": {"text": "COPY the name", "detail": "COPY the closing line"},
}
# The shortest a staging can be and still play its move, in seconds.
_SHORTEST = {"journey": 6.0, "versus": 4.0, "correction": 5.0, "stack": 4.0}
_LONGEST = 20.0   # the recipe's limit for one shot; a longer beat is told in several


def skeleton(name: str, seconds: float = 24.0) -> list[dict]:
    """A shot list for ``scene.directed-film`` in this arc's order, with the copy still to be written.

    Its placeholder copy says what to write; it is not meant to be published."""
    if not 10 <= seconds <= 90:
        raise ProductionError("a film skeleton needs 10 to 90 seconds")
    arc = get(name)
    shots = [{"kind": beat["shot"], "seconds": max(_SHORTEST.get(beat["shot"], 2.4), beat["share"] * seconds),
              **json.loads(json.dumps(_FIELDS[beat["shot"]]))} for beat in arc["beats"]]
    scale = seconds / sum(shot["seconds"] for shot in shots)
    if scale < 0.8:
        raise ProductionError(f"{arc['title']} has {len(shots)} beats and does not fit {seconds:g} s; "
                              "give it more time or choose a shorter arc")
    film = []
    for shot in shots:
        length = shot["seconds"] * scale
        parts = math.ceil(length / _LONGEST)
        film += [{**shot, "seconds": round(length / parts, 2)} for _ in range(parts)]
    return film
