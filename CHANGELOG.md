# Changelog

## Unreleased

### Faster checks

- CI is split into short parallel jobs. `python -m tools.run_tests` runs the
  test suite in parallel locally too. `unittest discover` still works.
- The `procedural-draft` pipeline draws every 12th frame of a browser scene and
  holds it: same size, length and sound in a fraction of the time. Receipts and
  review pages flag the result as placeholder media. CI drafts every scene
  sample this way with `python -m tools.render_samples`.
- Rendering every sample at full quality in every format is now a workflow to
  start by hand, *Render full samples*, instead of part of every push.

### Compare stories before production

- Studio, `videogenome concepts` and MCP `compare_films` show up to three
  distinct shot sequences, their timing and the reasons for each suggestion.
  Choose a look independently from ten matching examples. Save the choice in
  a storyboard and use the existing copy and render workflow.
- The CLI writes a reusable JSON comparison and an optional offline HTML page.
  See the [walkthrough](docs/compare-stories.md) for a sample brief.
- New composed film IDs account for the brief, so different facts under the
  same opening line no longer replace one another's saved inputs. Existing
  saved templates keep their IDs.
- Numeric claims can no longer match an overflowing number in a brief.

### Motion comics and review frames

- Turn a short exchange into a [four-panel motion comic](docs/motion-comic.md).
  The new template draws both characters, letters the balloons, matches the
  button to the sky on the cut and assembles the page in three aspect ratios.
- Contact sheets for composed films now sample each internal shot and use
  spare tiles for reveals, comparisons and journey stops.

### Production fixes

- Replacing a named media reference at the same path now invalidates the
  dependent generation cache. Declare these inputs in `produce.references`.
- Automatic media and speech requests preserve frame timing. Short sound
  effects could lose samples when the duration was rounded to milliseconds.
- Restore the video frame rate before mixing cuts and crossfades in FFmpeg.

### A film for any brief, with any language model
- `videogenome film --brief ...` makes a video for a brief no template tells. The
  writer chooses the shots and what each is for (a storyboard); `videogenome.direct`
  composes them into an ordinary template with typed slots, sound cues and gates;
  the existing copy checks, layout checks, render and receipt do the rest. If no
  storyboard passes, a story arc is used and the output says so. A brief without a
  subject ends `incomplete`. `--arc`, `--storyboard` and `--storyboard-only` keep
  the story in human hands. A composed template states that nobody has reviewed it.
- The same for agents (MCP `design_film`) and people (Studio, *No template tells
  your story?*, which also works from a story arc with no model connected).
- Any model connects with `VIDEOGENOME_LLM_URL` and `VIDEOGENOME_LLM_MODEL`, or
  `VIDEOGENOME_LLM_COMMAND`, without a pipeline file. Chat servers that reject a
  reply schema or a temperature now work: the request is repeated with less.
- `videogenome bench SUITE --model A --model B` compares models, and suites may hold
  briefs without a template (`examples/briefs/any-film.json`).
- Code settles what a brief decides (a number and the words after it, the brand, a
  stated button or source) instead of asking a model to copy it, and sends back
  lines that stop mid-sentence, end in part of a word or repeat the instructions.
- Slot properties `brief_words` (a title may only use words from the brief),
  `stated_numbers` (a written line may only use numbers the brief
  states) and `max_chars`. Writers now also see the length limit of text inside a
  recipe's list of objects, which was missing from their instructions.

### Directed films, story arcs and a slideshow check (a slice of #18)
- `scene.directed-film`: a film as a list of shots. Nine stagings, each with its own
  composition and camera, one mark handed from shot to shot, eight ways to change
  shots, and ten looks. New library `recipes/_lib/vg-film`.
- Templates `social.directed-promo`, `educational.directed-explainer` and
  `social.myth-buster`, each in ten looks and three shapes, with sound cues computed
  from the shot list. Ten styles, a genome and a brief suite go with them.
- 14 story arcs in `arcs/` (`videogenome arcs`, MCP `arcs`), each with typed beats,
  what it suits, what the brief must supply and honest hooks.
- `videogenome critique VIDEO` measures slideshow habits: empty frame, frozen
  stretches, no recomposition, one layout throughout. The figures are in every
  receipt and review page as advice; no gate depends on them.
- `docs/direction-map.md` lists every name in #18 and what exists for it, including
  what is partial or missing.

### Older scenes get a camera
- `scene.steps`, `scene.history-timeline`, `scene.how-it-works`, `scene.code-snippet`,
  `scene.chart-story`, `scene.paper-popup` and `scene.painted-story` move in on what
  matters and back out again. Param `camera` sets how far; 0 is the earlier fixed
  view. The chart's takeaway now comes after the close view, at 7.7 s of 12.

### The style families are complete (closes #12, #13, #14, #15 and #16)
- `docs/style-coverage.md` (built by `python -m tools.style_coverage`) maps all 110
  starter, adjacent and class names in #12 to #16 to a style, a genome or a recipe,
  with the level read from disk. Every starter look renders from a template in
  16:9, 9:16 and 1:1; each recipe behind them has at least three presets; each
  starter template has copy examples, a sample job and a bench brief that lacks
  facts. Tests enforce all of this, so it cannot quietly regress.
- Three real looks that the low-poly template already rendered now have styles:
  `low-poly-pastel`, `low-poly-dusk` and `low-poly-technical` (white line work,
  a drawing style and not an engineering drawing). Reviewed in all three formats.
- 19 described-only adjacent looks: motion comics, voxel world, hologram and HUD,
  toon-shaded 3D, stylized clay 3D, particle system, scientific visualization,
  exploded view, architectural flythrough, isometric miniature, etching,
  lithograph, film noir, expressionist silhouettes, 16mm film grain, fashion
  editorial, product macro, photo essay with Ken Burns moves, and the like. Each
  states what it must not be presented as and its nearest renderable looks.
  Footage looks need supplied, rights-cleared material.
- Acquisition methods that are classes rather than looks (handheld UGC, screen
  recording, documentary naturalism, product CGI) map to their genomes, with a
  note where the match is partial (music-video montage, talking head plus B-roll).
- New bench suite `examples/briefs/kinetic-promo.json`, with two briefs that lack
  facts, for the one starter template that had no missing-facts brief.
- #11 stays open: it also tracks #18 and #19.

### Six more painted media (a slice of #19)
- `scene.painted-story` and `social.painted-story` gain **impasto oil** (thick
  bristle touches with a lit and a shadowed edge over a canvas weave), **gouache**
  (flat matte planes, a lighter plane inside each form, dry-brushed rims),
  **oil pastel** (waxy crossing layers on dark paper, tooth showing through),
  **pen and wash** (ink line with a wash slightly off-register), **dry brush**
  (broad drags breaking on the paper grain) and **crayon** (bright primaries, fat
  waxy strokes, white gaps), with styles `impasto-oil`, `gouache`, `oil-pastel`,
  `pen-and-wash`, `dry-brush-blocks` and `childrens-crayon`. Reviewed frame by frame in
  16:9, 9:16 and 1:1 on all three landscapes; every medium is now covered by the
  render-twice determinism test. Sky and water edges are no longer roughened, which
  had left a gap along the horizon in the opaque media. Simulations only: no real
  paint or wax, and the landscapes are invented.

### The whole #19 inventory is mapped (P0 of #19)
- 46 new described-only styles (`styles/*.json`) cover every name on the issue's
  list of 83 that nothing in the library covered: Jiangnan garden,
  sunlit greenery, pastel, picture-book looks, ukiyo-e, letterpress, Bauhaus, pop silkscreen,
  risograph, stencil, sticker and receipt collage, Perler beads, cave and
  petroglyph, Greek vase, illuminated manuscript, Delft tiles, 1-bit, green-screen
  CRT, ASCII, synthwave, VHS, cyberpunk, instrument panel, thermal, X-ray, soft 3D,
  aurora glass, shape morph, pastel, notes and canvas interfaces, lab notebook,
  exam grading and overlay sheets. Each says what is simulated, what it must not
  be presented as, and its nearest renderable styles.
- `docs/claude-drawing-map.md` (built by `python -m tools.claude_drawing_map`)
  maps all 83 names to a style and its derived level: **34 render today, 49 are
  described only**. Nothing was copied from the upstream project, whose code was
  not run. Ancient and historic looks are homages, never artefacts; interface
  looks are generic and carry no real product's name or layout.
- Overlaps resolved rather than duplicated: linocut is covered by the woodcut
  look, ballpoint and sketchbook doodles by notebook doodle.

### Fixes
- MCP provider: a server that failed or never answered the `initialize` handshake
  was left running, and finished sessions never closed their pipes (unclosed-file
  warnings in the tests). Sessions now stop the server in stages (close stdin,
  terminate, kill), join the readers and close every pipe.
- Studio: a percent-encoded NUL byte in `/files/`, `/media/` or `/static/` URLs
  raised inside the handler and dropped the connection; it now answers 404.
  `/static/` paths are now percent-decoded like the other file routes.
- Removed unused imports and loop variables that shadowed the `label` helper.

### Studio shows what it makes
- New landing page, **Showcase**: bundled renders playing, one story in many
  looks, one job in three shapes, backdrops and sounds.
- Library cards, style cards, the editor, the recipe lab and My renders play
  video instead of showing stills or illustrations. Entries with no render say why.
- Looks are chosen from pictures, and up to four can be compared side by side.
- `previews/` ships with the package (about 17 MB), made by
  `python -m tools.studio_media` and served through an authenticated `/media/` route.
- `videogenome gif`, and a GIF button on finished videos in Studio.
- Faster library and style pages: template descriptions are cached.
- README: a recording of the Studio and grids of the new looks.

### Picture that draws itself (a slice of #19)
- New class `painted-story`: recipe `scene.painted-story` and template
  `social.painted-story` (18 s; 9:16, 16:9, 1:1). Three invented landscapes in
  eight simulated media, with styles for each: watercolour draw-on, ink wash,
  coloured pencil, graphite, cyanotype, mosaic, stained glass, cross-stitch.
  It cannot paint a supplied subject, portrait or real place.

### Editorial paper collage (a slice of #18)
- New class `collage-story`: recipe `scene.collage-story` and template
  `social.collage-story` (18 s; 9:16, 16:9, 1:1). A pasted-up headline, three
  points with code-drawn die-cut illustrations and a closing board, in eight
  design languages with styles for each. It does not use photographs;
  `collage-motion` stays described only.

### Cutaway explainer: narrated scene templates
- New class `cutaway-explainer`: recipe `scene.cutaway-explainer` and template
  `educational.cutaway-explainer` (9:16, 58 s). A narrated reel that cuts a
  wild honeybee nest open: wax glands, combs growing down in a 3D cut-open
  trunk (three.js) with festoons hanging between them, why cells are
  hexagons and tilt about 13 degrees, brood, pollen and honey under a magnifier,
  the honey cost of wax, and a recap. The drawn figures are sourced in the
  recipe's notes. Presets: storybook, field-guide, night-hive.
- The first code-animated template with narration: one speech slot per chapter
  (Kokoro in `open-source-local`), the spoken line shown word for word on
  screen, music ducked under the voice, and a source slot that is verbatim and
  required. Music, the honeybee buzz and the page turn are `music` and `sound`
  slots, filled from openly licensed stock (Wikimedia Commons, Openverse) by
  `cc0-stock` or supplied as job assets.
- `audio.transition` 0.3.0 adds a `buzz` kind and `bee-buzz` preset: a
  synthesized insect flying past (wingbeat tone, Doppler bend, stereo pass).
- Bench suite `examples/briefs/cutaway-explainer.json`.
- `videogenome narration TAKE JOB` splits one reading, paused between
  paragraphs, into a template's voice slots: one gain for the take, each clip
  padded to its track and bound as an owned asset with the stated rights; a
  missing pause or an over-long paragraph is refused.

### Drawn, data and motion-design looks (#14)
- `scene.stat-reveal` 0.3.0 and `commercial.stat-highlights` 0.4.0 add `swiss`
  (flush-left type on a column grid), `editorial` (serif figures, hairline rules),
  `whiteboard` and `chalkboard` (counts in hand lettering that land on the exact
  value, a hatched meter only for shares, an eraser between beats).
- `scene.sketch-explainer` 0.2.0 and `educational.sketch-explainer` 0.2.0 add
  `notebook` (ruled page, ballpoint). Boards and pens move to `vg-draw/board.js`.
- 11 new renderable styles (chalkboard, notebook doodle, blueprint, Swiss grid,
  editorial typography, kinetic typography, minimal geometric motion, UI
  microinteractions, icon flow diagram, animated chart, animated route map), most
  of them existing recipes that had no style entry; Whiteboard Explainer now also
  renders numbers. Four described-only ones: animated infographic, live
  dashboard, split-screen comparison, collage motion.
- Styles can tell `promo` and `journey` narratives; a gallery recipe whose slots
  differ carries its own `sample`.
- The stroke font accepts the minus sign and thin spaces (word units such as
  "12 GW" no longer stop a hand-lettered count).
- Fixed: a slot's character budget could exceed the recipe's own limit (the
  four-character floor let a prefix take 4 characters where the recipe accepts 3).
- README: animated showcase, delivery-format and style GIFs, rendered from the
  recipes by `python -m tools.readme_media`; the library table now lists the
  story, craft, sketch, paper and woodcut classes.
- **Compatibility:** jobs pinned to `commercial.stat-highlights` 0.3.0 or
  `educational.sketch-explainer` 0.1.0 must update `template_version`; the
  earlier looks draw the same pixels.

### Character and craft looks (#12, #13)
- `scene.character-story` 0.2.0 and `social.character-story` 0.2.0 add
  `game-cutscene`, `line-art`, `anime-cel`, `flat-vector`, `rubber-hose`,
  `comic-panels` and `manga-screentone`. The comic looks give each beat a framed
  panel and end on a three-panel page.
- `scene.puppet-story` 0.2.0 and `social.puppet-story` 0.2.0 add `felt-board`,
  `embroidery`, `paper-collage`, `silhouette-theatre`, `sand-animation` and
  `origami-figure` (new library `vg-story/craft.js`).
- 13 new renderable styles and six described-only ones (rotoscope, isometric
  pixel world, toy-brick miniature, tilt-shift miniature, object animation,
  cut-paper infographic).
- **Compatibility:** jobs pinned to 0.1.0 of either template must update
  `template_version`; the ten earlier looks draw the same pixels. The style
  name "origami" now resolves to `origami-figure`, not `paper-craft`.

### Style library
- **Style registry** (`styles/*.json`, `schemas/style.schema.json`): named,
  versioned looks with aliases, visual and motion tokens, an emulation statement,
  limits, fallbacks and rights. Level, delivery formats and render cost are
  derived from recipes and templates. 17 renderable starter styles and five
  described-only ones; a style is never silently substituted. See `docs/styles.md`.
- `videogenome styles` (search, filters, `--gallery` of side-by-side stills with
  one invented sample text per narrative) and `videogenome style`; `--style` on
  `fill` and `create`; MCP `styles` and `style` tools; a Studio style gallery.
- **Character and puppet stories:** `scene.character-story` (limited, pixel, dark
  pixel grunge, stick figure, silent film) and `scene.puppet-story` (paper
  cut-out, coloured shadow, hand puppet, simulated stop-motion clay) on a shared
  rig (`vg-story`); templates `social.character-story` and `social.puppet-story`.
- **3D stories:** `scene.diorama-story` (HD pixel sprites in 3D, cardboard) and
  `social.diorama-story`; `scene.lowpoly-world` and `educational.lowpoly-world`.
- **Explainers and history:** `scene.sketch-explainer` (whiteboard, sketchnote,
  chalkboard, blueprint) with stroke utilities (`vg-draw`);
  `scene.paper-popup`; `scene.woodcut-history`; each with a template.
- `scene.stat-reveal` 0.2.0 and `commercial.stat-highlights` 0.3.0 add the
  `counter-story` look.
- Fixed: text limits counted `"Source: {{source}}"`-style literals one character
  short, so copy at the advertised limit could be rejected by the recipe.
- Fixed: in Studio, choosing a view while it was still starting bounced back to
  the library.

### Quiz challenge class
- **New genome `quiz-challenge`** (template level): a beat-the-clock quiz short built
  for a phone screen. 2-4 shared answers wait at the bottom as big bins; each round the
  question slams in at full width over an empty answer slot, a big 3-2-1 counts down,
  then the right answer's colour floods the screen out of its bin, the answer fills the
  slot and a one-line reason or twist appears before the colour wipes off; the outro
  recaps every answer, asks for the viewer's score, closes on a call to action and
  link, and fades back into the opening frame so the short loops.
- `scene.quiz-challenge`: a Canvas recipe on a musical beat grid (`bpm`) shared with
  the music bed; every prompt shares one size; option words in the hook take their
  colours and option words in a reason get pills (`die See = the sea`); throws when an
  answer is not an option, hints or reasons are partial, or the duration is too short
  to read. Presets slate, paper, neon and sunrise; 16:9, 9:16 and 1:1.
- `social.quiz-challenge`: five rounds in 21.6 s at 112.5 bpm, with ticks, a chime and
  a hit per reveal and a whoosh per wipe cued to the grid, and no fade to black at the
  end; questions, answers, hints, reasons, options, CTA and link are verbatim, with an
  `answer_accuracy` human gate. Sample job, copy examples (Spanish articles, planets
  and moons) and a bench suite. The genome prompt records why the first, app-like
  version of this design failed on a phone.
- Blueprint schema: `timeline.audio_tracks` takes up to 48 tracks (was 32), so a
  five-round short can cue six sounds per round.
- `audio.transition`: a `chime` kind (two bell strikes, struck at the start) and the
  `tick` and `chime` presets.

### Review and delivery
- `output.review_frames` (schema 0.6.0) names the frames a template's contact sheet
  shows. Without it, shots longer than 10 s now give one tile per ~5 s slice instead
  of a single frame.
- `output.silent_cut` (schema 0.6.0) also delivers `NAME.silent.mp4`, the picture with
  no audio, for posting with in-app trending sound; the review page links it.
- Browser pages now fail the capture when a script, stylesheet, image or font they
  load is missing (for example a recipe that forgot to declare a shared library),
  instead of rendering blank frames.

### Multi-format delivery
- **One job, several aspect ratios** (blueprint schema `0.6.0`): `output.formats`
  lists the other aspect ratios a template is authored and reviewed for, with
  optional per-format title-card and caption sizes. Every format is validated at
  its own size, copy examples included. See `docs/delivery-formats.md`.
- `--format` (repeatable, comma lists, `9:16` or `9x16`, `all`) on `validate`,
  `compile`, `render`, `produce`, `make` and `create`; several formats write
  `NAME.<format>.mp4` and `receipt.<format>.json`. Receipts and plans record their
  format; a gate that fails in any format fails the run.
- Media is produced per format (`generated/<format>/`, `job.<format>.produced.json`);
  frame-independent media such as music and sound effects is produced once and
  reused. A job holding produced media refuses to render in another format.
- Copy contracts are the tightest across formats, and layout problems name the
  format they occur in.
- **Layout check**: code-rendered scenes are loaded with the real params at each
  format's size and stepped through their clock without capturing frames, so copy
  a scene cannot fit is reported in seconds, naming the slot and format. It runs in
  MCP `check_inputs`, before Studio and MCP renders, on the Studio's *Check my copy*,
  and inside writer fills (`fill`, `create`) as revision feedback, whenever the
  operator's pipeline renders recipes.
- All 20 code-animated templates now render 16:9, 9:16 and 1:1 (chart story: 16:9
  and 9:16), each sample rendered and reviewed in every format; their minor versions
  are bumped. The catalog lists every format and `--orientation` matches any of them;
  genome formats must cover what their templates render.
- Studio: a *Deliver in* picker for templates with several formats, per-format
  results with a switcher, and formats in template details. MCP: `formats` on
  `render` and `check_inputs`, one contact sheet image per format.

### Scene layout fixes
- `scene.stat-reveal` lists its closing recap as rows in square frames, where
  three columns left labels too narrow to fit.
- `scene.route-map` shrinks its distance and time counters to fit their column
  (down to a legible floor) instead of failing in 16:9.
- `scene.feature-launch` frames the focused UI higher and the callout lower in
  square frames, so they no longer overlap; 9:16 output is unchanged.
- Audio production requests no longer carry the frame size (one-time cache refresh).

### Studio experience
- Rebuilt the Studio around a visual template library, a guided editor, a motion
  lab and a searchable render history, with a responsive navigation drawer.
- Search styles, filter by category/format/readiness, sort, and bookmark favorites.
  Original style illustrations distinguish concepts from actual rendered samples.
- Restore copy drafts by workspace and template, see live copy checks, keep edits
  after errors, follow render stages, retry failed work, and reopen a render's
  original copy without replacing its video.
- Show actual recipe preset values in the controls, with keyboard focus states,
  field labels, live status announcements and reduced-motion support.
- Bundle Inter locally under the SIL Open Font License. Add browser user-journey
  coverage and a separate CI job publishing desktop/mobile screenshots.

### Fixed
- MCP sessions survive malformed JSON-RPC requests and report protocol errors;
  tool arguments now enforce the advertised schemas before dispatch.
- Studio rejects malformed JSON, invalid body lengths, unsupported controls,
  non-finite numbers and mistyped render settings before queuing work.
- Video playback supports suffix and open-ended byte ranges, returns 416 for
  unsatisfiable ranges, and streams files in bounded chunks. HEAD requests
  return metadata without reading the video.
- Workspace HTML, HTM and SVG responses disable scripts and forms; filenames
  containing spaces, Unicode, `#` or `%` produce usable download URLs.
- Installed wheels include sample jobs and brief suites, restoring Studio
  sample copy and library previews. CI checks the installed package outside
  the source checkout.
- Input checks retain supplied null/empty values for type validation and
  recognize required blueprint defaults. Numeric slots must be finite;
  capture validates frame rate, duration, dimensions, seed and still time.
- Run history counts readable summaries rather than incomplete run folders
  and skips corrupt summaries and symlinks outside the workspace.

## 0.7.0 — a library of video classes, three cockpits, code that runs unmodified

### Added
- **Genome library** (`genomes/<id>/genome.json` + `prompt.md`, `schemas/genome.schema.json`):
  every class of video with a level derived from what exists: **template**
  (brief to video), **code** (recipes with params) or **prompt** (an authoring
  prompt for an agent). `videogenome library`, `videogenome genome ID [--prompt]`.
  30 classes: 24 ready to fill, 2 ready code, 4 prompt only.
- **Scene recipes and templates for the classes model-made video galleries are
  full of**, authored to a shared quality bar and reviewed frame by frame:
  stat reveals and animated charts, an app-launch UI promo, event teasers (3-2-1
  and days-to-go), how-it-works diagrams, history timelines, quotes over
  generative art (9:16 and 1:1), a tempo-locked beat visualizer, route maps on
  Natural Earth coastlines, browser-only code reveals (16:9 and 9:16) and motion
  showreels (16:9 and 9:16), each with sample jobs and bench briefs.
- **Studio** (`videogenome studio`): a local web UI to browse the library, fill a
  template from a brief or by hand with live checks, render and review, tune any
  recipe's params, render your own HTML, and connect agents. Token-protected,
  localhost-only, workspace-confined. `videogenome previews` renders library previews.
- **MCP server** (`videogenome mcp`): agents read slot contracts, write the copy,
  `check_inputs`, `render` (contact sheet returned as an image), preview recipes,
  `capture_html` their own code, and use every genome's authoring prompt as an MCP prompt.
- **Run code unmodified**: pages are served from a virtual origin (ES modules,
  import maps, `fetch` of sibling files; everything else blocked); Web Audio is
  rendered offline in lockstep with the frames and muxed in sync; `--click` for
  click-to-play pages. Shared libraries at `/_lib/`: the `vg-scene` toolkit and a
  vendored three.js 0.169 (MIT, checksummed). `videogenome recipe-new` scaffolds
  2D or three.js scenes.
- Blueprint schema additions: `grounded_with` (a verbatim value must sit next to
  its label in the brief), `whole_quote` (a quote must be the entire quotation),
  verbatim number inputs grounded in the brief's numbers.

### Changed
- Writers must return every required slot; verbatim slots may be `null` and
  ungrounded ones become *missing* (exit 4) rather than *failed*. Written slots
  are listed before verbatim ones, short verbatim values match whole words only
  (scale units such as `M` match "million"), candidate phrases drop sentence
  openers and connectors, and incomplete drafts never keep rejected values.
- `videogenome validate` accepts jobs whose producible media is still to be
  produced and lists it; rendering a pending plan is refused.
- Optional whole-slot items in produced request arrays are dropped when the slot is
  left out, so templates can map `value_1..value_6` onto variable-length recipe lists.
- Validation is fast again: schema meta-validation and recipe discovery are cached
  (the full library validates in under a second).
- Recipe provenance hashes include the shared libraries a recipe uses.

## 0.6.0 — from one-off prompts to a system: briefs, writers and code-animated scenes

Galleries of model-made videos show what a frontier model can write once as
code. This release makes that class of result repeatable: the animation becomes
a deterministic recipe, the blueprint locks it, and any model fills a brief.

### Added
- **Writers and `videogenome fill`**: a new plugin kind (`videogenome.writers`)
  with `openai-chat` (Ollama, llama.cpp, vLLM, hosted APIs; JSON-schema
  constrained output) and `command` (prompt on stdin) adapters. Profiles declare
  a `writer`. `fill` turns a brief into a job using slot contracts derived from
  the blueprint: title-card capacity, caption reading speed, narration words per
  locked second, scene-recipe text limits and enums. Replies are checked by the
  compiler and by the renderer's glyph measurement (`Renderer.check_copy`), and
  problems go back with the exact value. Writes `<job>.fill.json`.
- **Verbatim grounding and honest refusals**: input `fill` policy (`write`,
  `verbatim`, `never`); verbatim slots must match the brief, candidate phrases
  are extracted for the writer, and ungrounded proposals become *missing*.
  Missing required facts end with exit status 4 and a draft job.
- **`copy_examples`** in blueprints (schema 0.5.0): expert-written brief and
  ideal values, shown to the writer and validated like a reply.
- **`videogenome create`**: brief to finished video in one command (fill,
  produce, render, gates, review). Measured narration that overruns its slot
  (`CopyTooLong`) goes back to the writer to shorten exactly that copy.
- **`videogenome bench`**: fill rate, first-attempt rate, attempts, writer time
  and honest-refusal rate over a brief suite; `--render` also gates every video.
  `examples/briefs/smoke.json` has twelve briefs, including two that lack
  facts and an injection attempt.
- **Virtual clock for browser rendering**: `"timing": "clock"` recipes and the
  new **`videogenome capture`** render ordinary animation code
  (requestAnimationFrame, performance.now, Date, timers, CSS/WAAPI) frame-exactly
  and byte-reproducibly. Pages may load only files beside them.
- **Scene recipes**: `scene.kinetic-type` (kinetic typography with an
  accent-circle wipe), `scene.steps` (process explainer with check marks and
  recap) and `scene.title-sting` (fly-in brand reveal with impact, sweep and
  tagline), each with presets and measured text fitting.
- **Templates**: `social.kinetic-promo`, `educational.steps-explainer` and
  `commercial.title-sting`, with sound cues on each scene's beats and sample jobs.
- **Review page** exporter (`<output>.review.html`, on by default): video,
  measurements, gates with evidence, pending human decisions, provenance and the
  brief/writer behind the copy. Exporters gain an optional `finalize(receipt)`.
- Profile `procedural-writer` (procedural media + Qwen2.5-3B on Ollama).

### Changed
- Copy examples and fill policies on the text templates (vertical-tips 0.2.0,
  title-card-sequence 0.3.0, narrated-slides, cc0-documentary, code-typing-reel,
  product-turntable, captioned-explainer 0.2.0), and verbatim-only testimony,
  names and calls to action in `social.ugc-testimonial` 0.2.0 (now with caption
  cues) and `commercial.cinematic-product-reveal` 0.2.0. Example jobs pin the new versions.
- The compiler exposes `copy_issues()` to report every copy problem at once.
- Browser recipes are confined to their own directory instead of any `file://` URL.

## 0.5.0 — procedural media, CC0 sourcing and a mix that holds up

### Added
- **Procedural recipe layer** (`recipes/`, `schemas/recipe.schema.json`,
  `videogenome.procedural`): deterministic generators with JSON-Schema params,
  defaults, presets and seeds. They run as **Python** (numpy/scipy) or **browser**
  (WebGL / Canvas in headless Chromium, offline, seeded) recipes. Nine recipes:
  `visual.aurora`, `visual.bokeh`, `visual.dot-wave`, `visual.shader-gradient`,
  `visual.flow-lines`, `audio.ambient-pad`, `audio.lofi-beat`, `audio.pulse`,
  `audio.transition`.
- Recipe toolkits: `kit` (writers, OKLab palettes, noise, dithering, parallel
  frames), `dsp` (theory, oscillators, filters, reverb, delay, BS.1770
  loudness matching FFmpeg, band balance, mastering), `instruments` and `shapes`.
- `procedural` capability and provider (MIT, per-item provenance with recipe hash
  and resolved params). `videogenome recipes` and `videogenome recipe ID --preset
  --set k=v` let a person or model preview and tweak parameters.
- **CC0 / public-domain retrieval**: `openverse` (images, sounds, music) and
  `wikimedia-commons` (footage, images, audio) providers. They filter licences
  per item, skip restricted items and record title, creator and source page as
  rights evidence. Providers can now report rights per item (`reports_rights`).
- **Kokoro-82M narration** wrapper (`pipelines/kokoro/kokoro_tts.py`).
- Profiles: `procedural` (CI), `cc0-stock`, `piper-local`; `open-source-local`
  now uses Kokoro + CC0 + procedural.
- Schema 0.4.0 additions: `title_card.background_input` / `background_dim`
  (moving backgrounds behind cards, dimmed in RGB), still-image `motion` (Ken
  Burns via supersampled zoompan), timeline `ducking` (frame-exact gain curves
  under other tracks), input `enum` and `default`, nested and typed request templates.
- Template `educational.cc0-documentary`; existing templates now use procedural
  backdrops, music beds, ducking, motion and transition whooshes.

### Fixed
- **True-peak overs after AAC encoding.** The master now measures the decoded
  file and re-encodes with corrective gain until it is under the ceiling. The
  previous code reel measured +0.75 dBFS.
- Placeholder audio is now silence of the right length. It was tones and beeps
  that loudness mastering pushed up to full level.
- Captions use the template's pinned typeface with a lighter box.
- Partially failed `produce` runs keep the inputs they finished.
- Request text keeps line breaks and indentation, so code is typed correctly.
- Card background scrims dim in RGB; the YUV `drawbox` scrim turned colours brown.
- Blender turntable colours are converted from sRGB to linear (they rendered far too light).
- Openverse requests stay within the anonymous 20-results page limit.
- Retrieval relaxes long prompts into shorter queries, ranks by title relevance,
  and skips news, interview and portrait material (title, description, artist and credit).
- `produce` reports why each fallback happened.

## 0.4.0 — composable, plugin-based pipelines

### Added
- **Four extension points** with Python entry points: `videogenome.providers`,
  `videogenome.renderers`, `videogenome.analyzers`, `videogenome.exporters`;
  plus `plugins.register()` for in-process use. `videogenome plugins` lists them.
- **Open capability registry**: `speech`, `voice_conversion`, `music`, `sound`,
  `image`, `video`, `typing`, `render_3d`. Plugins may declare new capabilities.
- **Pipeline profiles** (`schemas/pipeline.schema.json`): providers, routes
  (single, `fallback`, `chain`), voice and style roles, renderer, analyzers and
  exporters; `extends`, `${ENV}` expansion and an honest `verification` field.
  Selected with `--pipeline` or `VIDEOGENOME_PIPELINE`. Listed by `videogenome pipelines`.
- **Generic adapters**: `command` (argv, no shell, free-text placement rules,
  optional placeholders), `openai-compatible` (speech and images), `comfyui`
  (API workflows with node bindings and frame transforms), `mcp` (stdio
  JSON-RPC tool calls, code-argument guard) and `placeholder` (labelled
  animatic media).
- **`produce` and `make` commands.** Producible inputs (schema 0.4.0) are built from
  text slots, routed, conformed to locked timing (speech padded or rejected
  as too long), cached per request, and recorded with provenance and the
  operator's rights attestation. A supplied input always wins.
- `model_3d` input and asset kind for reference models; auto-binding of shots
  to their single media input.
- **Shipped profiles**: `animatic` (CI), `open-source-local` (Piper,
  Type-Simulator, Blender; manually verified), `blender-mcp` (manually
  verified), and examples for Kokoro-FastAPI, LocalAI, ComfyUI,
  stable-diffusion.cpp and espeak-ng.
- `pipelines/blender/turntable.py`: headless product turntable that works with
  `blender -b` or an MCP server's `blender_python_exec`.
- **Templates**: `educational.narrated-slides`, `educational.code-typing-reel`,
  `commercial.product-turntable`, with example jobs and
  `tools/create_product_model.py` (a procedural `.glb`).
- Gate checks accept any metric an analyzer reports. Metrics with no analyzer
  stay `not_evaluated` with a reason. Receipts record the pipeline and flag
  placeholder media.
- Docs: `docs/plugins-and-pipelines.md`, `docs/open-source-stack.md`.

### Changed
- Rendering is composed by `videogenome.pipeline.run_render`: renderer,
  analyzers, gates, exporters. `render()` keeps its signature. Receipt
  `measurements` now carries `not_applicable`, `sources` and per-analyzer `details`.

## 0.3.0 — usable product release

### Added
- **Installable CLI.** `pip install .` provides a `videogenome` command; schemas
  and reviewed templates ship inside the wheel. `videogenome --version`.
- **Templates by id.** Jobs may set `"template": "social.vertical-tips"` and work
  from any directory. `scaffold` now writes the id and lists only required inputs.
- **External template directories** trusted by the operator via `--templates DIR`
  or `VIDEOGENOME_TEMPLATE_PATH`; ambiguous ids are rejected.
- **`videogenome doctor`** checks Python, jsonschema, FFmpeg/ffprobe, required
  filters, `drawtext` baseline alignment, encoders, fontconfig and every catalog font.
- **`catalog --self-contained` / `--table`**, plus `duration_seconds`,
  `self_contained`, `machine_checked_gates` and `style` in catalog entries.
- **Schema 0.3.0** (superset of 0.2.0):
  - `style.title_card`: locked font, weight, alignment, size range, line limit,
    safe margins, palette-checked colours, accent rule, kicker size, entrances.
  - `direction.kicker_template` for small accent lines above headlines.
  - `timeline.transitions` (`crossfade`, `dip`) and programme `fade_in_frames` /
    `fade_out_frames`; programme length and shot start frames never change.
  - `output.loudness` (two-pass EBU R128) and `output.poster_frame`.
  - `quality_gates[].check` with `integrated_lufs`, `true_peak_dbtp`,
    `black_seconds`, `blank_seconds`, `longest_blank_seconds`, `longest_silence_seconds`.
- **Copy fitting.** The compiler picks the largest locked size that fits and balances
  line breaks, rejecting copy that cannot fit. The renderer pins one font file
  and measures real glyphs, shrinking further only when needed.
- **Executed measurements** on every render (loudness, true peak, LRA, black,
  blank picture, silence) and machine-checked gate results with evidence.
  `render` exits 3 when an automated gate fails.
- **Sidecars**: SRT and WebVTT captions, poster frame and per-shot contact sheet,
  all hashed in the receipt.
- New renderable template **`social.vertical-tips`** (9:16, 13.5 s, -14 LUFS) and
  example job; **`educational.title-card-sequence` 0.2.0** upgraded to the new
  typography with dips and a blank-picture gate.
- Receipt now records renderer/FFmpeg versions, the pinned font (with
  substitution warning), executed title layout, picture transitions and
  loudness normalisation details.

### Changed
- Every render runs one finishing pass, with PCM audio between intermediate clips, for both
  v0.1 and v0.2 plans. Video-segment audio is sample-exact and AAC is encoded once.
- Legacy (0.1/0.2) title cards keep their look but wrap long copy instead of
  running off the frame, and reject copy that cannot fit.
- Blueprint validation moved to `videogenome.blueprint`; `tools/validate.py`
  remains as the CLI entry point and compatibility import.
- Optional audio inputs that the job omits now skip their audio track.
- `scaffold` refuses to overwrite an existing file. Render output must be `.mp4`.
