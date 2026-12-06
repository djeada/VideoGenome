"""Stills of every implemented style with the same sample copy, as one offline, searchable page.

Cards of one narrative contract (story, explainer, history, data, promo, journey)
share their text, so what differs is the style. A recipe whose slots differ (a
flow diagram, a chart) carries its own ``sample`` on the same invented subject. The page shows what each recipe draws; it
does not judge it. Looks, comfort and suitability stay a person's call.
"""
from __future__ import annotations

import html
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Callable, Iterable

from videogenome import styles
from videogenome.compiler import ProductionError, read_json
from videogenome.formats import label

SIZES = {"16x9": (1280, 720), "9x16": (720, 1280), "1x1": (1080, 1080)}
CONTRACT_TITLES = {"story": "Character stories", "explainer": "Explainers", "history": "History",
                   "data": "Numbers", "promo": "Promos and type", "journey": "Journeys"}


def content(root: Path | None = None) -> dict:
    return read_json((root or styles.BUILTIN_STYLES) / "gallery" / "content.json")


def still_request(shared: dict, impl: dict, aspect: str) -> tuple[str, dict]:
    """The contract and the procedural request that draws one implementation with the shared copy."""
    mapping = shared["recipes"].get(impl["recipe"])
    if mapping is None:
        raise ProductionError(f"The gallery has no sample copy for {impl['recipe']}")
    contract = shared["contracts"][mapping["contract"]]
    width, height = SIZES[aspect]
    params = mapping["sample"] if "sample" in mapping else {**contract["params"], **mapping.get("params", {})}
    return mapping["contract"], {
        "recipe": impl["recipe"], "preset": impl["preset"], "media": "image", "width": width, "height": height,
        "fps": 24, "duration_seconds": mapping.get("duration_seconds", contract["duration_seconds"]),
        "still_seconds": mapping.get("preset_still_seconds", {}).get(
            impl["preset"], mapping.get("still_seconds", contract["still_seconds"])),
        "seed": 7, "params": params}


def _render(request: dict, destination: Path) -> None:
    from videogenome.providers.procedural import ProceduralProvider
    with tempfile.TemporaryDirectory(prefix="videogenome-gallery-") as directory:
        result = ProceduralProvider("procedural", {}).generate("procedural", request, Path(directory))
        done = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(result.path),
                               "-q:v", "3", str(destination)], capture_output=True, text=True)
        if done.returncode:
            raise ProductionError(f"FFmpeg could not write {destination.name}: {done.stderr[-400:]}")


def build(output: Path, *, names: Iterable[str] = (), aspects: Iterable[str] = ("16x9",), workers: int = 4,
          log: Callable[[str], None] = lambda _: None) -> Path:
    """Render stills into ``output`` and write ``output/index.html``. Returns the page."""
    aspects = list(dict.fromkeys(aspects))
    if unknown := [a for a in aspects if a not in SIZES]:
        raise ProductionError(f"Unknown format {unknown[0]!r}; choose from {', '.join(SIZES)}")
    wanted = {styles.get(name).id for name in names}
    rows = [row for row in styles.library() if not wanted or row["id"] in wanted]
    shared = content()
    output.mkdir(parents=True, exist_ok=True)
    jobs, cards = [], []
    for row in rows:
        card = {**row, "stills": {}, "contract": row["narratives"][0]}
        for impl in row["implementations"][:1]:
            for aspect in aspects:
                if row["templates"] and label(aspect) not in row["formats"]:
                    continue
                card["contract"], request = still_request(shared, impl, aspect)
                card["stills"][aspect] = f"{row['id']}-{aspect}.jpg"
                jobs.append((request, output / card["stills"][aspect]))
        cards.append(card)

    def one(job: tuple[dict, Path]) -> None:
        _render(*job)
        log(f"still    {job[1].name}")

    with ThreadPoolExecutor(max_workers=max(1, workers)) as pool:
        list(pool.map(one, jobs))
    page = output / "index.html"
    page.write_text(_page(cards, shared["note"]), encoding="utf-8")
    return page


def _page(cards: list[dict], note: str) -> str:
    e = html.escape
    sections = []
    for contract, title in CONTRACT_TITLES.items():
        group = [c for c in cards if c["contract"] == contract and c["stills"]]
        if group:
            sections.append((title, group))
    if prompt_only := [c for c in cards if not c["stills"]]:
        sections.append(("Described only: no code renders these", prompt_only))
    body = []
    for title, group in sections:
        body.append(f"<section><h2>{e(title)}</h2><div class='grid'>")
        for card in group:
            images = "".join(f"<img loading='lazy' class='f{a}' src='{e(p)}' alt='{e(card['title'])} at {e(label(a))}'>"
                             for a, p in card["stills"].items())
            cost = card["seconds_per_output_second"]
            facts = [card["level"], card["production"], card["family"], *card["narratives"], *card["formats"]]
            if cost:
                facts.append(f"declared cost {cost:g}s per second of video")
            templates = "".join(f"<li><code>{e(t['id'])}</code> "
                                + " ".join(f"<code>{e(k)}={e(str(v))}</code>" for k, v in t["inputs"].items())
                                + "</li>" for t in card["templates"])
            search = " ".join([card["id"], card["title"], card["summary"], *card["aliases"], *facts,
                               *card["motion"].values(), *(str(v) for v in card["look"].values())]).casefold()
            body.append(
                f"<article data-search='{e(search)}' data-level='{e(card['level'])}' "
                f"data-formats='{e(' '.join(card['formats']))}' data-cost='{cost or ''}'>"
                f"<div class='stills'>{images or '<p class=none>No preview: nothing renders this style.</p>'}</div>"
                f"<h3>{e(card['title'])} <code>{e(card['id'])}</code></h3><p>{e(card['summary'])}</p>"
                f"<p class='facts'>{e(' · '.join(facts))}</p><p class='truth'>{e(card['emulation'])}</p>"
                + (f"<ul>{templates}</ul>" if templates else "")
                + f"<details><summary>Limits and fallbacks</summary><ul>"
                + "".join(f"<li>{e(x)}</li>" for x in card["limits"])
                + f"<li>Nearest styles: {e(', '.join(card['fallbacks']))}</li></ul></details></article>")
        body.append("</div></section>")
    return _SHELL.replace("{note}", e(note)).replace("{body}", "".join(body))


_SHELL = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>VideoGenome style gallery</title>
<style>
body{font:15px/1.45 system-ui,sans-serif;margin:24px;background:#f6f5f2;color:#1c1b1f}
h2{margin:32px 0 12px} h3{margin:10px 0 4px;font-size:16px} code{font-size:12px;color:#555}
.bar{position:sticky;top:0;background:#f6f5f2;padding:10px 0;display:flex;gap:8px;flex-wrap:wrap}
input,select{font:inherit;padding:6px 8px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:18px}
article{background:#fff;border:1px solid #ddd;border-radius:10px;padding:12px}
.stills{display:flex;gap:6px;align-items:flex-start} .stills img{min-width:0;border-radius:6px}
.f16x9{flex:16} .f9x16{flex:5} .f1x1{flex:9} .stills img{width:0}
.facts{color:#555;font-size:13px} .truth{font-size:13px;border-left:3px solid #c9a227;padding-left:8px}
.none{color:#777;padding:30px 0} [hidden]{display:none!important}
</style></head><body>
<h1>VideoGenome style gallery</h1>
<p>{note} Stills show what the code draws; looks and viewing comfort have not been judged by a person.</p>
<div class="bar">
<input id="q" type="search" placeholder="Search look, medium, motion, narrative" size="40">
<select id="level"><option value="">Any readiness</option><option>template</option><option>code</option><option>prompt</option></select>
<select id="format"><option value="">Any delivery</option><option>16:9</option><option>9:16</option><option>1:1</option></select>
<select id="cost"><option value="">Any render cost</option><option value="2">Up to 2s per second</option>
<option value="4">Up to 4s per second</option></select>
</div>
{body}
<script>
const $ = (id) => document.getElementById(id);
function apply() {
  const words = $("q").value.toLowerCase().split(/\\s+/).filter(Boolean);
  const level = $("level").value, format = $("format").value, cost = Number($("cost").value);
  for (const card of document.querySelectorAll("article")) {
    const d = card.dataset;
    card.hidden = !words.every((w) => d.search.includes(w)) || (level && d.level !== level) ||
      (format && !d.formats.split(" ").includes(format)) || (cost && !(d.cost && Number(d.cost) <= cost));
  }
  for (const section of document.querySelectorAll("section"))
    section.hidden = !section.querySelector("article:not([hidden])");
}
for (const id of ["q", "level", "format", "cost"]) $(id).addEventListener("input", apply);
</script></body></html>
"""
