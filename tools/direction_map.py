"""Write docs/direction-map.md from docs/direction-map.json and the libraries.

Issue #18 lists creative grammars from two public projects. This page says, for
each name, what VideoGenome has. Levels are read from disk, never typed. Run
`python -m tools.direction_map` after a change; a test fails if the page is stale.
"""
from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "docs" / "direction-map.json"
PAGE = ROOT / "docs" / "direction-map.md"

HEAD = """# Direction, story and motion (#18): what exists and what does not

Issue #18 collects creative grammars from two public projects, Bang Motion and
Vox Director. This page maps the names it lists to what VideoGenome has. It was
written from the issue's text: the upstream pipelines were not run, and none of
their code, scripts, palettes or artwork is copied. Upstream claims about what
holds viewers are treated as defaults to try, not as findings.

`template` renders from a filled template, `code` from a recipe or a film
skeleton, `prompt` is described only, `missing` has nothing yet. **Partial**
means something renders but covers less than the name suggests; the note says
what is left out.

{summary}

{tables}
"""


def build() -> str:
    from videogenome import arcs, genomes, styles
    from videogenome.procedural import catalog
    level = {("style", row["id"]): row["level"] for row in styles.library()}
    level |= {("genome", row["id"]): row["level"] for row in genomes.library()}
    level |= {("arc", row["id"]): row["level"] for row in arcs.library()}
    level |= {("recipe", recipe): "code" for recipe in catalog.discover()}
    level[("none", None)] = "missing"
    mapping = json.loads(DATA.read_text(encoding="utf-8"))
    entries = [entry for group in mapping for entry in group["entries"]]
    if unknown := sorted({str(e["id"]) for e in entries if (e["kind"], e["id"]) not in level}):
        raise SystemExit(f"unknown ids in {DATA.name}: {unknown}")
    counts = Counter("partial" if e["partial"] and level[(e["kind"], e["id"])] != "prompt" else level[(e["kind"], e["id"])]
                     for e in entries)
    tables = []
    for group in mapping:
        rows = ["| Name in the issue | Here | Level | Note |", "|---|---|---|---|"]
        for e in group["entries"]:
            here = f"{e['kind']} `{e['id']}`" if e["id"] else "none"
            rows.append(f"| {e['upstream']} | {here} | {level[(e['kind'], e['id'])]}"
                        f"{', **partial**' if e['partial'] else ''} | {e['note']} |")
        tables.append(f"## {group['group']}\n\n" + "\n".join(rows))
    order = ("template", "code", "partial", "prompt", "missing")
    summary = f"**{len(entries)} names mapped:** " + ", ".join(f"{counts[k]} {k}" for k in order if counts[k]) + "."
    return HEAD.format(summary=summary, tables="\n\n".join(tables)).rstrip() + "\n"


if __name__ == "__main__":
    PAGE.write_text(build(), encoding="utf-8")
    print(f"wrote {PAGE}")
