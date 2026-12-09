"""Write docs/style-coverage.md from docs/style-coverage-map.json and the libraries.

Issues #12 to #16 name starter and adjacent looks. This page maps every name to
the style, class (genome) or procedural recipe that covers it and shows the
maturity read from disk: `template` fills from a brief, `code` renders from a
recipe, `prompt` is described only. Run `python -m tools.style_coverage` after
changing styles or genomes; tests fail if the page is stale.
"""
from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

from videogenome import genomes, styles
from videogenome.procedural import catalog

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "docs" / "style-coverage-map.json"
PAGE = ROOT / "docs" / "style-coverage.md"

HEAD = """# Style coverage for the families of #11

Issues #12 (pixel, illustrated 2D, character stories), #13 (craft, puppetry, stop
motion), #14 (whiteboard, sketchnote, counters, motion design), #15 (stylized 3D,
procedural worlds) and #16 (vintage, cinematic, documentary, editorial) each name
starter and adjacent looks. This page maps every name to what covers it today.

A look is not a video class (see the [video ontology](video-ontology.md)): looks
are **styles**, video classes are **genomes** (each with templates and recipes),
and procedural backgrounds are **recipes**. Acquisition methods such as handheld
UGC or screen recording are classes, not looks, so they map to a genome.
Maturity is derived from what exists on disk, never typed here:

| Level | Meaning |
|---|---|
| `template` | a template fills it from a brief and renders it |
| `code` | a recipe renders it but no template exposes it |
| `prompt` | described only: asking to render it fails and offers the nearest styles; build it with `videogenome style ID --prompt` |

A described look is not a promise of support. Aesthetic judgment (craft,
recognisability, temporal consistency, narrative clarity) stays with a human
reviewer, and a successful render is not publication approval. Footage-based
looks need supplied, rights-cleared material and never present generated or
staged material as authentic evidence.

{tables}
"""


def levels() -> dict[str, dict[str, str]]:
    return {"style": {row["id"]: row["level"] for row in styles.library()},
            "genome": {row["id"]: row["level"] for row in genomes.library()},
            "recipe": {recipe_id: "code" for recipe_id in catalog.discover()}}


def build() -> str:
    mapping = json.loads(DATA.read_text(encoding="utf-8"))
    known = levels()
    missing = [f"{row['kind']} {row['id']}" for issue in mapping for group in issue["groups"] for row in group["rows"]
               if row["id"] not in known[row["kind"]]]
    if missing:
        raise SystemExit(f"unknown ids in {DATA.name}: {sorted(set(missing))}")
    tables = []
    for issue in mapping:
        counts: Counter = Counter()
        body = []
        for group in issue["groups"]:
            rows = ["| Name | Covered by | Level | Note |", "|---|---|---|---|"]
            for row in group["rows"]:
                level = known[row["kind"]][row["id"]]
                counts[level] += 1
                rows.append(f"| {row['label']} | {row['kind']} `{row['id']}` | {level} | {row['note']} |")
            body.append(f"### {group['group']}\n\n" + "\n".join(rows))
        tally = ", ".join(f"{counts[k]} {k}" for k in ("template", "code", "prompt") if counts[k])
        tables.append(f"## #{issue['issue']}: {issue['title']}\n\n{sum(counts.values())} names: {tally}.\n\n" + "\n\n".join(body))
    return HEAD.format(tables="\n\n".join(tables)).rstrip() + "\n"


if __name__ == "__main__":
    PAGE.write_text(build(), encoding="utf-8")
    print(f"wrote {PAGE}")
