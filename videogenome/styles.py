"""The style registry: named look-and-motion treatments, independent of story and delivery.

A style lives in ``styles/<id>.json``. It names what a person asks for ("paper
cut-out puppet", "sketchnote") and points at the recipe presets that realise
it. Everything about readiness is derived from what exists, as for genomes:

* ``template`` - a ready-to-fill template can select the preset;
* ``code``     - a recipe has the preset but no template exposes it;
* ``prompt``   - described only. Asking to render it fails and names the nearest
  styles; another style is never substituted.
"""
from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

from jsonschema import Draft202012Validator

from videogenome.compiler import ProductionError, read_json
from videogenome.resources import DATA_ROOT, SCHEMAS, template_roots

STYLE_SCHEMA = SCHEMAS / "style.schema.json"
BUILTIN_STYLES = DATA_ROOT / "styles"
# What a style can tell: one list, in the schema.
NARRATIVES: tuple[str, ...] = tuple(
    json.loads(STYLE_SCHEMA.read_text(encoding="utf-8"))["properties"]["narratives"]["items"]["enum"])
STYLE_PATH_ENV = "VIDEOGENOME_STYLE_PATH"
LEVELS = ("template", "code", "prompt")
_PLACEHOLDER = re.compile(r"^\{\{(\w+)\}\}$")


@dataclass(frozen=True)
class Style:
    data: dict
    path: Path

    @property
    def id(self) -> str:
        return self.data["id"]

    @property
    def names(self) -> list[str]:
        return [self.id, self.data["title"], *self.data["aliases"]]


def style_roots(extra: Iterable[Path] = ()) -> list[Path]:
    candidates = [BUILTIN_STYLES, *(Path(p) for p in os.environ.get(STYLE_PATH_ENV, "").split(os.pathsep) if p),
                  *map(Path, extra)]
    roots: list[Path] = []
    for candidate in candidates:
        resolved = candidate.expanduser().resolve()
        if resolved.is_dir() and resolved not in roots:
            roots.append(resolved)
    return roots


def _key(name: str) -> str:
    """Names match however they are punctuated: "Low-Poly Neon 3D" is "low poly neon 3d"."""
    return re.sub(r"[^a-z0-9]+", "", name.casefold())


def schema_errors(data: object, path: Path) -> list[str]:
    schema = json.loads(STYLE_SCHEMA.read_text(encoding="utf-8"))
    errors = [f"/{'/'.join(map(str, e.absolute_path))}: {e.message}"
              for e in sorted(Draft202012Validator(schema).iter_errors(data), key=lambda e: list(e.absolute_path))]
    if errors:
        return errors
    assert isinstance(data, dict)
    if path.stem != data["id"]:
        errors.append(f"file name {path.name!r} must match id {data['id']!r}")
    if data["id"] in data["fallbacks"]:
        errors.append("a style cannot be its own fallback")
    if data["production"] == "physical" and data["implementations"]:
        errors.append("a physical production technique cannot be implemented by a code recipe")
    return errors


def discover(extra: Iterable[Path] = ()) -> dict[str, Style]:
    found: dict[str, Style] = {}
    names: dict[str, str] = {}
    for root in style_roots(extra):
        for path in sorted(root.glob("*.json")):
            try:
                data = json.loads(path.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError) as exc:
                raise ProductionError(f"Cannot read {path}: {exc}") from exc
            if problems := schema_errors(data, path):
                raise ProductionError(f"Invalid style {path}: {'; '.join(problems)}")
            style = Style(data, path)
            if style.id in found:
                raise ProductionError(f"Style id {style.id!r} is defined more than once")
            for name in style.names:
                if names.setdefault(_key(name), style.id) != style.id:
                    raise ProductionError(f"Style name {name!r} is claimed by {names[_key(name)]!r} and {style.id!r}")
            found[style.id] = style
    return found


def get(name: str, extra: Iterable[Path] = ()) -> Style:
    """Find a style by id, title or alias."""
    for style in discover(extra).values():
        if _key(name) in map(_key, style.names):
            return style
    raise ProductionError(f"Unknown style {name!r}; run `videogenome styles`")


def library_errors(extra: Iterable[Path] = (), *, recipe_dirs: Iterable[Path] = ()) -> dict[str, list[str]]:
    """Cross-file checks: every implementation and fallback must exist."""
    from videogenome.procedural import catalog
    styles = discover(extra)
    recipes = catalog.discover(recipe_dirs)
    report: dict[str, list[str]] = {}
    for style in styles.values():
        errors = []
        for impl in style.data["implementations"]:
            recipe = recipes.get(impl["recipe"])
            if recipe is None:
                errors.append(f"unknown recipe {impl['recipe']!r}")
            elif impl["preset"] not in recipe.data.get("presets", {}):
                errors.append(f"recipe {impl['recipe']} has no preset {impl['preset']!r}")
        errors += [f"unknown fallback {f!r}" for f in style.data["fallbacks"] if f not in styles]
        if not style.data["implementations"] and not any(styles[f].data["implementations"]
                                                        for f in style.data["fallbacks"] if f in styles):
            errors.append("a prompt-only style needs a fallback that can be rendered")
        report[str(style.path)] = errors
    return report


def _template_index(template_dirs: Iterable[Path] = ()) -> list[tuple[dict, dict]]:
    """Every catalog entry with its blueprint."""
    from videogenome.catalog import discover as templates
    from videogenome.compiler import ROOT
    return [(entry, read_json(ROOT / entry["path"])) for entry in templates(template_dirs=template_dirs)]


def _selections(blueprint: dict, recipe: str, preset: str) -> list[dict]:
    """The input values that make this blueprint render ``recipe`` with ``preset`` ([{}] if locked to it)."""
    found: list[dict] = []
    for spec in blueprint["inputs"].values():
        request = (spec.get("produce") or {}).get("request") or {}
        if request.get("recipe") != recipe:
            continue
        wanted = request.get("preset")
        slot = _PLACEHOLDER.match(wanted or "")
        if wanted == preset:
            found.append({})
        elif slot and preset in blueprint["inputs"].get(slot[1], {}).get("enum", []):
            found.append({slot[1]: preset})
    return found


def describe(style: Style, templates: list[tuple[dict, dict]], recipes: dict) -> dict:
    implementations, used, formats = [], [], set()
    for impl in style.data["implementations"]:
        recipe = recipes.get(impl["recipe"])
        if recipe is None or impl["preset"] not in recipe.data.get("presets", {}):
            continue
        implementations.append({**impl, "recipe_version": recipe.data["version"], "runtime": recipe.data["runtime"],
                                "libraries": recipe.data.get("libraries", []),
                                "seconds_per_output_second": recipe.data.get("cost", {}).get("seconds_per_output_second")})
        for entry, blueprint in templates:
            if selections := _selections(blueprint, impl["recipe"], impl["preset"]):
                ratios = [f["aspect_ratio"] for f in entry["formats"]]
                formats.update(ratios)
                used.append({"id": entry["id"], "inputs": selections[0], "formats": ratios,
                             "duration_seconds": entry["duration_seconds"]})
    level = "template" if used else "code" if implementations else "prompt"
    costs = [i["seconds_per_output_second"] for i in implementations if i["seconds_per_output_second"]]
    return {**{k: v for k, v in style.data.items() if k != "style_schema"}, "level": level,
            "implementations": implementations, "templates": used, "formats": sorted(formats),
            "seconds_per_output_second": min(costs) if costs else None}


def _context(template_dirs: Iterable[Path] = ()) -> tuple[list, dict]:
    from videogenome.procedural import catalog
    return _template_index(template_dirs), catalog.discover()


def _haystack(row: dict) -> str:
    parts = [row["id"], row["title"], row["summary"], row["family"], row["emulation"], *row["aliases"],
             *row["narratives"], *(str(v) for v in row["look"].values()), *row["motion"].values()]
    return " ".join(parts).casefold()


def library(extra: Iterable[Path] = (), *, query: str | None = None, level: str | None = None,
            family: str | None = None, narrative: str | None = None, aspect: str | None = None,
            max_cost: float | None = None, template_dirs: Iterable[Path] = ()) -> list[dict]:
    """Styles by readiness. Every word of ``query`` must appear somewhere in the style."""
    templates, recipes = _context(template_dirs)
    rows = [describe(style, templates, recipes) for style in discover(extra).values()]
    words = (query or "").casefold().split()
    order = {name: index for index, name in enumerate(LEVELS)}
    return sorted((row for row in rows
                   if (not level or row["level"] == level) and (not family or row["family"] == family)
                   and (not narrative or narrative in row["narratives"]) and (not aspect or aspect in row["formats"])
                   and (max_cost is None or (row["seconds_per_output_second"] is not None
                                             and row["seconds_per_output_second"] <= max_cost))
                   and all(word in _haystack(row) for word in words)),
                  key=lambda row: (order[row["level"]], row["family"], row["id"]))


def detail(name: str, extra: Iterable[Path] = (), *, template_dirs: Iterable[Path] = ()) -> dict:
    templates, recipes = _context(template_dirs)
    return describe(get(name, extra), templates, recipes)


def resolve(name: str, template_id: str | None = None, extra: Iterable[Path] = (),
            *, template_dirs: Iterable[Path] = ()) -> dict:
    """The template and input values that render a style. Fails, naming alternatives, rather than substitute."""
    row = detail(name, extra, template_dirs=template_dirs)
    if row["level"] != "template":
        how = ("no template exposes it; preview its recipe with `videogenome recipe`" if row["level"] == "code"
               else f"it is prompt-only ({'; '.join(row['limits'])})")
        raise ProductionError(f"Style {row['id']!r} cannot fill a template: {how}. "
                              f"Nearest styles, if you choose one: {', '.join(row['fallbacks'])}")
    if template_id is None:
        return row["templates"][0]
    for entry in row["templates"]:
        if entry["id"] == template_id:
            return entry
    raise ProductionError(f"Template {template_id!r} cannot render style {row['id']!r}; "
                          f"it works with {', '.join(t['id'] for t in row['templates'])}")


def pin(inputs: dict, selection: dict) -> dict:
    """Add a style's input values to a job's inputs, refusing to overwrite a different choice."""
    for name, value in selection.items():
        if name in inputs and inputs[name] != value:
            raise ProductionError(f"Input {name!r} is {inputs[name]!r} but the style needs {value!r}")
    return {**inputs, **selection}


def prompt(row: dict) -> str:
    """An authoring brief assembled from the style's tokens, for a model asked to build or extend it."""
    lines = [f"# {row['title']}", "", row["summary"], "", f"Truthfulness: {row['emulation']}", "", "## Look"]
    lines += [f"- {key}: {', '.join(value) if isinstance(value, list) else value}" for key, value in row["look"].items()]
    lines += ["", "## Motion"] + [f"- {key}: {value}" for key, value in row["motion"].items()]
    lines += ["", "## Narratives", ", ".join(row["narratives"]), "", "## Limits"] + [f"- {x}" for x in row["limits"]]
    if row.get("needs"):
        lines += ["", "## Needs"] + [f"- {x}" for x in row["needs"]]
    if row["implementations"]:
        lines += ["", "## Existing code"] + [f"- {i['recipe']} preset {i['preset']}" for i in row["implementations"]]
    else:
        lines += ["", "No code renders this style yet."]
    if row.get("authoring"):
        lines += ["", "## Authoring notes"] + [f"- {x}" for x in row["authoring"]]
    lines += ["", "Follow docs/scene-authoring.md: a clock-timed, offline, seeded page with typed, bounded parameters."]
    return "\n".join(lines) + "\n"
