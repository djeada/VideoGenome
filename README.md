# VideoGenome

**Encode creativity. Generate anything.**

<p align="center">
  <img src="docs/media/showcase.gif" width="960" alt="Nine VideoGenome scenes playing at once: kinetic type, a comic-panel story, a shadow-puppet story, a low-poly 3D world, a whiteboard counter, a route map, a chalkboard explainer, a 3D product hero and a cardboard diorama">
  <br><sub>Nine of 39 ready-to-fill video classes, rendered from code with invented sample copy. No footage, no API keys.</sub>
</p>

Frontier models can write striking videos as code: kinetic type, data stories,
product launches, explainers, 3D scenes. Galleries such as
[awesome-opus5-5-videos](https://github.com/yihui-dev/awesome-opus5-5-videos)
collect hundreds of them, each a one-off prompt and a screen recording.
VideoGenome is the system behind that kind of result. A class of video is
written once as deterministic, parameterised code, locked into a template with
its timing, sound and quality gates, and then produced from a plain-language
brief by anyone: a person in a web UI, an agent over MCP, a script, or a small
local model.

~~~bash
videogenome create social.kinetic-promo --pipeline procedural-writer -o out/harbourline.mp4 \
  --brief "Promo for Harbourline, a ferry app: buy tickets in ten seconds, see live departures, board by scanning your phone."
~~~

The output is a frame-exact MP4 with measured loudness and gates, a provenance
receipt and a review page. Names, quotes and numbers are copied from the brief,
never invented. Add `--format all` and the same job is also laid out and
rendered for 16:9 and 1:1 ([delivery formats](docs/delivery-formats.md)).

<p align="center">
  <img src="docs/media/formats.gif" width="860" alt="One sketchnote explainer drawn at the same moment in 16:9, 9:16 and 1:1: steps in a row on the wide frame, in a column on the tall and square ones">
  <br><sub>One job, three shapes: the layout is solved again for each shape, not cropped.</sub>
</p>

## See it in the Studio

~~~bash
videogenome studio --pipeline procedural --open
~~~

<p align="center">
  <img src="docs/media/studio.gif" width="800" alt="A recording of the VideoGenome Studio: rendered sample videos playing on the front page, one story switching between looks, three looks compared side by side, and a look chosen from pictures in the video editor">
  <br><sub>A recording of the local Studio, driven by <code>tools/readme_media.py</code>.</sub>
</p>

The front page plays real renders of the bundled sample jobs, so you see what a
class produces before you fill it. Looks are picked from moving samples and can
be compared side by side, and a finished video can also be saved as a GIF
(`videogenome gif VIDEO -o clip.gif` from the CLI).

## The library: prompt, code or ready to fill

Every class of video is a **genome** with a level derived from what actually
exists, so it is always clear what you are getting:

| Level | What exists | What you do |
|---|---|---|
| **TEMPLATE** | Code plus a locked template with typed slots, copy examples and gates | Give a brief or fill the slots, get a finished video |
| **CODE** | A recipe: deterministic code with bounded parameters and presets | Pick a preset, tune parameters, preview |
| **PROMPT** | An authoring prompt only | Hand it to your agent, which writes the code; preview with `capture`; promote it |

~~~bash
videogenome library            # every class by level
videogenome styles             # named looks (pixel art, paper craft...), see docs/styles.md
videogenome arcs               # story arcs, and a film shot list from one
videogenome genome route-map   # one class: templates, recipes, what you bring, limits
videogenome genome physics-sim --prompt   # the authoring prompt for an agent
~~~

| Family | Ready to fill (template level) |
|---|---|
| Typography | Kinetic type promo · title-card explainer |
| Data | Headline stat reveal · animated chart with one takeaway |
| Explainer | Narrated cutaway (a bees' nest cut open, Kokoro voice) · how-it-works system diagram · whiteboard and sketchnote · paper pop-up · history timeline · step-by-step · narrated slides · captioned still · software walkthrough (your recording) |
| Brand | Title sting · motion-design showreel |
| Product | 3D product hero (three.js stand-in: bottle, can, jar, box, device) · app launch with stylised UI · product turntable (your .glb) · cinematic reveal (your footage) |
| 3D | Cinematic title over a generated valley flyover or orbital sunrise · low-poly world explainer |
| Social | Directed film: promo, explainer or myth-buster told in shots with a moving camera, ten looks · event teaser (3-2-1 and days-to-go) · editorial paper collage · vertical tips listicle · beat-the-clock quiz challenge · UGC testimonial (your footage) |
| Story | [Four-panel motion comic](docs/motion-comic.md) · character micro-story · picture that draws itself · puppet and craft story · diorama story in 3D (HD pixel, cardboard) · route map on Natural Earth coastlines |
| Generative / music | Quote or lyric loop over generative art · tempo-locked beat visualizer |
| Code | Browser code reveal with syntax highlighting · typing reel (Type-Simulator) |
| Documentary | Mini documentary from CC0 footage · woodcut print history |

The code-animated templates above render 16:9, 9:16 and 1:1 from one job
(the chart story supports 16:9 and 9:16). Review each format before publishing.

Ready code: generative backdrops (aurora, bokeh, dot wave, mesh-gradient shader,
flow lines) and procedural music and sound (pads, lo-fi, pulse, transitions).
Prompt only, for now: physics simulations, games in attract mode, infinite zooms.

## Make a motion comic

[![A robot switches on the sun, shown as a four-panel comic](previews/templates/social.motion-comic.jpg)](previews/templates/social.motion-comic.mp4)

The robot presses a button. On the next frame the same circle is the sun.
Change the dialogue, swap the speakers or turn the button into a moon or
ringed planet. [Try the example or write a brief](docs/motion-comic.md).

~~~bash
videogenome make examples/motion-comic/job.json --pipeline procedural --format all -o out/comic.mp4
~~~

## One story, many looks

A look is not a template. The same story, numbers or explainer can be drawn in
pixel art, rubber-hose cartoon, shadow puppets, stop-motion clay, a Swiss grid or
chalk on a board, and the copy, timing and sound cues stay the same:

<p align="center">
  <img src="docs/media/story-looks.gif" width="960" alt="One character story playing in eight looks at once: pixel art, stick figure, anime-style cel, rubber hose, shadow puppet, stop-motion clay, paper cut-out and sand animation">
</p>
<p align="center">
  <img src="docs/media/counter-looks.gif" width="640" alt="The same three numbers counting up in four looks: whiteboard, Swiss grid, editorial serif and chalkboard">
</p>

A picture can also draw itself, outline first and then painted far to near, in
fourteen simulated media (the grid shows the first eight; impasto oil,
gouache, oil pastel, pen and wash, dry brush and crayon are the newest). A headline and three points can be pasted up as a paper
collage in eight design languages:

<p align="center">
  <img src="docs/media/painted-looks.gif" width="960" alt="One village landscape painted in eight media at once: watercolour, ink wash, coloured pencil, graphite, cyanotype, mosaic, stained glass and cross-stitch">
</p>
<p align="center">
  <img src="docs/media/collage-looks.gif" width="960" alt="One paper-collage board in eight design languages: American retro, Swiss modern, punk zine, constructivist, 1970s groovy, newsprint, atomic age and gilded deco">
</p>

~~~bash
videogenome styles --search chalk                    # 77 renderable looks, 78 described only
videogenome create social.character-story --style "Rubber Hose" \
  --brief brief.txt --pipeline procedural-writer -o out/story.mp4
~~~

Every look says what it simulates: clay, paper, puppets, film and chalk here are
code, never claimed as photographed craft or archival footage. Looks that need a
real shoot or an artist stay described only and name their nearest renderable
alternatives. See [styles](docs/styles.md).

## Films, not slides

Cards that fade into the next card are what gives code-made video away. A
**directed film** is written as a list of shots instead: a line read close that
pulls back, two sides of an edge, a route that is walked, a claim that is struck
out. Each shot has its own camera, one small mark travels through all of them,
and ten looks change colour, type, background and cuts together. Start from one
of 14 story arcs, or fill a template:

~~~bash
videogenome arcs before-after-bridge --film 20     # a shot list to write into
videogenome create social.directed-promo --style "Luxury Dark" \
  --brief brief.txt --pipeline procedural-writer -o out/promo.mp4
videogenome critique out/promo.mp4                 # still stretches, empty frames, repeated layouts
~~~

**Compare stories before rendering.** Open Studio and choose **Compare stories**
or run the command below. See up to three different shot sequences side by
side. Pick a story and a look independently. No writer or rendering service is
needed for this step.

~~~bash
videogenome concepts --brief-file examples/planning/garden.txt \
  -o out/stories.json --html out/stories.html
~~~

[![Paper and Print](previews/styles/paper-and-print.jpg)](previews/styles/paper-and-print.mp4)
[![Cinematic Dark](previews/styles/cinematic-dark.jpg)](previews/styles/cinematic-dark.mp4)

The two clips use the same garden example. [See all ten looks and take a
story into the editor](docs/compare-stories.md).

No template for your idea? `film` lets the model choose the shots as well, and
composes a checked template from them. Any model behind an OpenAI-style chat API or
a command-line program can be connected, and any agent over MCP. Small models still
fail on some briefs and write clumsy lines
([measured results](docs/briefs-and-writers.md#films-without-a-template-2026-12-24-ollama-procedural)):

~~~bash
export VIDEOGENOME_LLM_URL=http://127.0.0.1:11434/v1 VIDEOGENOME_LLM_MODEL=qwen2.5:7b
videogenome film --pipeline procedural --format all -o out/seeds.mp4 \
  --brief "Promo for Millbrook Seed Library. Members borrow vegetable seeds in spring and return seeds in autumn. It is free."
~~~

`critique` works on any video file. Its findings are advice for a reviewer, not a
score of quality. See [directed films](docs/directed-films.md).

## Four ways in

| Who | Cockpit | Start |
|---|---|---|
| Anyone | **Studio**: a local web UI to watch samples, compare looks, fill a template from a brief or a form with live checks, render, make GIFs, tune recipes, run your own HTML | `videogenome studio --pipeline procedural-writer --open` |
| Agents | **MCP server**: the agent reads slot contracts, writes the copy, checks it, renders and sees a contact sheet; it can also render HTML it wrote | `claude mcp add videogenome -- videogenome mcp --pipeline procedural --workspace ~/vg-runs` |
| Power users | **CLI** | `videogenome --help` |
| Your own code | **Capture**: any self-contained HTML animation renders unmodified and frame-exactly, with its Web Audio | `videogenome capture page.html -o page.mp4 --size 1080x1920 --duration 12` |

All four share one service layer, so they apply the same checks, pipelines,
gates and receipts. See [cockpits](docs/cockpits.md).

## Install

Requires Python 3.10+, FFmpeg 6.1+ with ffprobe and fontconfig, and the Inter
font for on-brand type (`apt install fonts-inter`).

~~~bash
pip install '.[procedural,browser]'         # core, Python recipes, browser scenes
playwright install chromium-headless-shell  # once: scenes, capture, Studio previews
videogenome doctor
ollama pull qwen2.5:3b                      # optional: the local writer in `procedural-writer`
~~~

## How a video is made

1. **Recipe (code).** A scene is an HTML page that animates with ordinary code
   (`requestAnimationFrame`, timers, CSS animations, three.js). A virtual clock
   advances it exactly one frame per screenshot, so the same parameters give the
   same bytes at any size. Copy is a bounded parameter, fitted with measured
   glyphs; a page throws rather than overflow.
2. **Blueprint (template).** It locks the recipe's look, the shot timing, sound
   cues on the scene's beats, loudness targets and gates, and opens typed slots.
   Each slot says what it is used for and how much it can hold. Facts are
   `verbatim` and must appear in the brief; numbers must sit next to their labels.
3. **Copy.** A writer model (`fill`, `create`), an agent (MCP), a person (Studio)
   or a script fills the slots. Every value is checked by the compiler, the
   renderer's glyph measurement, the narration budget and a layout pass that
   loads each scene with the copy in every delivery format. A brief that lacks a
   required fact ends `incomplete` (exit 4), with nothing invented.
4. **Pipeline.** The operator's profile decides which tools produce media:
   procedural recipes, CC0 search, TTS, Blender, ComfyUI, MCP servers, your own
   commands. Jobs and agents never choose providers.
5. **Render and review.** FFmpeg assembles, masters loudness and measures; the
   receipt records hashes, provenance and gate results, and the review page lists
   what still needs a human decision.

## Measured, not assumed

* `videogenome bench SUITE.json` runs a suite of briefs for a writer and
  reports fill rate, first-attempt rate and honest-refusal rate.
  `examples/briefs/` holds suites for every class. Each suite includes briefs
  that lack required facts.
* On 2026-10-18 a local Qwen2.5-3B met expectations on 52 of 59 briefs across
  12 suites, including 12 of 12 general briefs and every brief in the chart,
  timeline, quote, beat and showreel suites. The misses are listed in
  [briefs and writers](docs/briefs-and-writers.md). Slots a writer composes
  (code, system diagrams) can still be invented, and a stated number can be
  reused for the wrong slot, which is why templates keep human review gates.
* `videogenome critique` measures slideshow habits in the finished picture, and
  every receipt and review page carries the figures. They inform a reviewer and
  fail nothing by themselves.
* Automated gates measure loudness, true peak, blank picture and silence. Every
  aesthetic and factual judgement stays `not_evaluated` until a person approves
  it. Rights are self-attested. A successful render is not publication approval.

## Status and limits

**v0.7.0.**

* Templates driven by text and code render end to end with no API keys.
* Media-heavy templates render when you supply media or choose a pipeline that
  produces it.
* Scene renders use software WebGL in headless Chromium, at roughly 2–6 s of
  compute per output second at 1080×1920.
* Web Audio inside captured pages is recorded; `<audio>`/`<video>` element
  playback and Workers' own timers are not.
* Several pipeline profiles are verified only against fake servers;
  `videogenome pipelines` says which.

## Develop

~~~bash
python -m pip install -r requirements-dev.txt && python -m playwright install chromium-headless-shell
python -m tools.validate                      # blueprints, copy examples, recipes, genomes
python -m tools.run_tests                     # the test suite, in parallel
python -m tools.render_samples -o out/samples # quick drafts of every code-animated sample
videogenome recipe-new scene.my-scene -o recipes/scene/my-scene [--three]
python -m tools.studio_media                  # re-render stale Studio previews (previews/)
python -m tools.readme_media                  # re-render the GIFs in this README (docs/media/)
~~~

CI validates everything, renders the reference examples, and drafts every
code-animated sample job end to end (delivery size, full sound, every 12th frame
drawn). The *Render full samples* workflow renders every frame in every format;
start it with `gh workflow run full-samples.yml` before a release or after a
change to the renderer.

## Documentation

- [Cockpits: Studio, MCP, CLI, capture](docs/cockpits.md)
- [Styles: looks and motion, separate from story and delivery](docs/styles.md)
- [Authoring a video class (genome, recipe, template)](docs/scene-authoring.md)
- [Briefs and writers](docs/briefs-and-writers.md)
- [Procedural recipes, scenes and capture](docs/procedural-recipes.md)
- [Blueprint authoring](docs/template-authoring.md) · [Video ontology](docs/video-ontology.md) · [Production pipeline](docs/production-pipeline.md)
- [Motion design, transitions, mastering and QA](docs/motion-design-and-delivery.md) · [Editorial timeline](docs/editorial-timeline.md)
- [Plugins and pipelines](docs/plugins-and-pipelines.md) · [Open-source stack](docs/open-source-stack.md)
- [Security, trust and media rights](docs/security-and-rights.md) · [Architecture](docs/architecture.md)
- [Roadmap](docs/roadmap.md) · [Changelog](CHANGELOG.md) · Agent roles: [AGENTS.md](AGENTS.md)

## Contributing and license

MIT licensed (three.js is vendored under its MIT licence; map data is Natural
Earth, public domain). See [CONTRIBUTING.md](CONTRIBUTING.md) and
[scene authoring](docs/scene-authoring.md). New classes need a genome with an
authoring prompt, recipes with presets, a template with fill policies and copy
examples, a sample job, bench briefs, and reviewed renders.
