"""Moving previews that ship with VideoGenome (``previews/``), and how stale they are.

``tools/studio_media.py`` renders them from this repository's own sample jobs and
recipes. Studio plays them; nothing else depends on them, and a missing preview
is shown as missing rather than replaced with something that was not rendered.
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

from videogenome.compiler import ProductionError, find_template, read_json
from videogenome.resources import DATA_ROOT

PREVIEW_ROOT = DATA_ROOT / "previews"
MANIFEST_NAME = "manifest.json"
KINDS = ("templates", "formats", "styles", "recipes")


def manifest() -> dict:
    path = PREVIEW_ROOT / MANIFEST_NAME
    try:
        data = read_json(path) if path.is_file() else {}
    except ProductionError:
        data = {}
    return {kind: data.get(kind, {}) for kind in KINDS}


def source_hash(kind: str, name: str) -> str:
    """What a preview was made from: if any of it changes, the preview is stale."""
    from videogenome.procedural import catalog
    digest = hashlib.sha256()
    recipe_ids: set[str] = set()
    if kind == "templates":
        blueprint = read_json(find_template(name))
        digest.update(json.dumps(blueprint, sort_keys=True).encode())
        for path in sorted((DATA_ROOT / "examples").glob("*/job.json")):
            job = read_json(path)
            if job.get("template") == name:
                digest.update(json.dumps(job, sort_keys=True).encode())
                break
        recipe_ids = _recipes_of(blueprint)
    elif kind == "styles":
        from videogenome import styles
        from videogenome.style_gallery import content, still_request
        impl = styles.detail(name)["implementations"][0]
        _, request = still_request(content(), impl, "16x9")
        digest.update(json.dumps(request, sort_keys=True).encode())
        recipe_ids = {impl["recipe"]}
    else:
        recipe_ids = {name}
    recipes = catalog.discover()
    for recipe_id in sorted(recipe_ids):
        if recipe_id in recipes:
            digest.update(recipes[recipe_id].sha256().encode())
    return digest.hexdigest()


def _recipes_of(blueprint: dict) -> set[str]:
    found = set()
    for spec in blueprint["inputs"].values():
        recipe = ((spec.get("produce") or {}).get("request") or {}).get("recipe")
        if isinstance(recipe, str) and "{{" not in recipe:
            found.add(recipe)
    return found
