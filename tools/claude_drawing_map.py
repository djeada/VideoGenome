"""Write docs/claude-drawing-map.md from docs/claude-drawing-map.json and the style library.

Maturity is read from the library, never typed: a style is `template` when a
template can fill it, `code` when a recipe preset exists, `prompt` when it is
only described. Run `python -m tools.claude_drawing_map` after changing styles;
tests fail if the page is stale.
"""
from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

from videogenome import styles

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "docs" / "claude-drawing-map.json"
PAGE = ROOT / "docs" / "claude-drawing-map.md"

HEAD = """# Claude Drawing inventory (#19): where each of the 83 styles stands

Issue #19 lists 83 styles from the public Claude Drawing skill. This page maps
every name on that list to a VideoGenome style, so none is lost and none is
overstated. It was written from the issue's inventory: the upstream code was
not run, and none of its code or artwork is copied here. Each style is an
original description (see its `emulation` and `limits`).

Maturity is derived from what exists on disk, as everywhere else
(see [styles](styles.md)):

| Level | Meaning |
|---|---|
| `template` | a template input renders it today |
| `code` | a recipe has the preset but no template exposes it |
| `prompt` | described only: asking to render it fails and offers the nearest styles; build it with `videogenome style ID --prompt` |

Several upstream names share one VideoGenome style where the looks are the same
(for example linocut is covered by the woodcut look). Where a style renders only
part of what the upstream name suggests, the note says so.

{summary}

{tables}
"""


def build() -> str:
    mapping = json.loads(DATA.read_text(encoding="utf-8"))
    level = {row["id"]: row["level"] for row in styles.library()}
    unknown = sorted({s["style"] for group in mapping for s in group["styles"]} - set(level))
    if unknown:
        raise SystemExit(f"unknown style ids in {DATA.name}: {unknown}")
    tables, counts = [], Counter()
    for group in mapping:
        rows = ["| Upstream | Style | Level | Note |", "|---|---|---|---|"]
        for entry in group["styles"]:
            counts[level[entry["style"]]] += 1
            rows.append(f"| {entry['upstream']} | `{entry['style']}` | {level[entry['style']]} | {entry['note']} |")
        tables.append(f"## {group['family']}\n\n" + "\n".join(rows))
    total = sum(counts.values())
    summary = (f"**{total} names mapped:** " + ", ".join(f"{counts[k]} {k}" for k in ("template", "code", "prompt") if counts[k])
               + ".")
    return HEAD.format(summary=summary, tables="\n\n".join(tables)).rstrip() + "\n"


if __name__ == "__main__":
    PAGE.write_text(build(), encoding="utf-8")
    print(f"wrote {PAGE}")
