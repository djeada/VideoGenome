# Styles: looks and motion, separate from story and delivery

A **genome** is a class of video (a character micro-story, a woodcut history). A
**style** is how something looks and moves ("paper cut-out puppet",
"sketchnote"). The two are independent of each other, of the narrative and of the
delivery shape (see [video ontology](video-ontology.md)), so a style never
duplicates a template: one template offers several looks through an enum input,
and the style registry names them.

## Using styles

```bash
videogenome styles                                   # every style by readiness
videogenome styles --search "paper" --aspect 9:16    # words, narrative, family, delivery, --max-cost
videogenome style "Low-Poly Neon 3D"                 # by id, title or alias
videogenome style watercolour-storybook --prompt     # authoring prompt for a model
videogenome create social.puppet-story --style "Colored Shadow Puppetry" \
  --brief brief.txt --pipeline procedural-writer -o out.mp4
videogenome styles --gallery out/gallery --format all   # side-by-side stills, out/gallery/index.html
```

`--style` (on `fill` and `create`) only pins the inputs the style declares. It
fails if the template cannot render that style, or if `--set` already chose
something else. Without a writer, set the same inputs in the job by hand.

Studio has a **Style gallery** view. It shows stills when you have rendered them
into its workspace (`videogenome styles --gallery WORKSPACE/style-gallery`) and
palette swatches otherwise. Agents use the MCP `styles` and `style` tools.

## Readiness is derived

| Level | Meaning |
|---|---|
| `template` | a template input selects the style's recipe preset |
| `code` | a recipe has the preset but no template exposes it |
| `prompt` | described only: asking to render it fails and lists the nearest styles |

Nothing declares its own level, formats or render cost: they come from the
recipes and templates on disk. Another style is never substituted.

Most of the library is described, not rendered, on purpose: a described style
tells an agent exactly what to build and refuses to fake it meanwhile.
[claude-drawing-map.md](claude-drawing-map.md) maps the 83 styles listed in
issue #19 to their entries and current level (regenerate with
`python -m tools.claude_drawing_map`; a test fails if it is stale).
[style-coverage.md](style-coverage.md) does the same for every starter and
adjacent look named in the family issues #12 to #16, mapping each to a style, a
class (genome) or a recipe (regenerate with `python -m tools.style_coverage`).

## The starter set

| Style | Template and input | Narrative |
|---|---|---|
| Pixel Art | `social.character-story` `look=pixel` | story |
| Dark Pixel Grunge | `social.character-story` `look=dark-pixel-grunge` | story |
| Stick Figure Story | `social.character-story` `look=stick-figure` | story |
| Limited Animation | `social.character-story` `look=limited` | story |
| Silent Film | `social.character-story` `look=silent-film` | story |
| Paper Cut-out Puppet | `social.puppet-story` `look=paper-cutout` | story |
| Hand Puppet Theatre | `social.puppet-story` `look=hand-puppet` | story |
| Colored Shadow Puppetry | `social.puppet-story` `look=shadow-puppet` | story |
| Stop-Motion Clay | `social.puppet-story` `look=stop-motion-clay` | story |
| HD Pixel Sprite 3D | `social.diorama-story` `look=hd-pixel-3d` | story |
| Cardboard Diorama | `social.diorama-story` `look=cardboard` | story |
| Whiteboard Explainer | `educational.sketch-explainer` `look=whiteboard` | explainer |
| Sketchnote | `educational.sketch-explainer` `look=sketchnote` | explainer |
| Paper Craft | `educational.paper-popup` `look=storybook` | explainer |
| Low-Poly Neon 3D | `educational.lowpoly-world` `look=neon` | explainer |
| Woodcut Print | `educational.woodcut-history` `look=oxblood` | history, explainer |
| Minimal Counter Story | `commercial.stat-highlights` `look=counter-story` | data |

## Neighbouring styles (#12 and #13)

| Style | Template and input |
|---|---|
| Game Cutscene | `social.character-story` `look=game-cutscene` |
| Line Art | `social.character-story` `look=line-art` |
| Anime-style Cel Shading | `social.character-story` `look=anime-cel` |
| Flat Vector Cartoon | `social.character-story` `look=flat-vector` |
| Rubber Hose | `social.character-story` `look=rubber-hose` |
| Comic Panels | `social.character-story` `look=comic-panels` |
| Manga Screentone | `social.character-story` `look=manga-screentone` |
| Felt and Fabric | `social.puppet-story` `look=felt-board` |
| Embroidery | `social.puppet-story` `look=embroidery` |
| Paper Collage (also "scrapbook") | `social.puppet-story` `look=paper-collage` |
| Silhouette Theatre | `social.puppet-story` `look=silhouette-theatre` |
| Sand Animation | `social.puppet-story` `look=sand-animation` |
| Folded Paper Figure (also "origami") | `social.puppet-story` `look=origami-figure` |

All are narrative `story`, in 16:9, 9:16 and 1:1. Pop-up books are covered by
Paper Craft, and hand-drawn cel animation by Full Hand-Drawn Animation, which is
a person's work and stays described only.

## Drawn, data and motion-design neighbours (#14)

| Style | Template and input | Narrative |
|---|---|---|
| Whiteboard Explainer (numbers too) | `commercial.stat-highlights` `look=whiteboard` | data |
| Chalkboard | `educational.sketch-explainer` `look=chalkboard`, `commercial.stat-highlights` `look=chalkboard` | explainer, data |
| Notebook Doodle | `educational.sketch-explainer` `look=notebook` | explainer |
| Blueprint (also "technical drawing") | `educational.sketch-explainer` `look=blueprint`, `educational.how-it-works` `look=blueprint` | explainer |
| Swiss Grid | `commercial.stat-highlights` `look=swiss`, `social.kinetic-promo` `look=swiss` | data, promo |
| Editorial Typography | `commercial.stat-highlights` `look=editorial` | data |
| Kinetic Typography | `social.kinetic-promo` `look=ink` | promo |
| Minimal Geometric Motion | `social.motion-showreel` `look=studio` | promo |
| UI Microinteractions | `commercial.feature-launch` `look=daylight` | promo |
| Icon Flow Diagram (also "diagram-driven storytelling") | `educational.how-it-works` `look=paper` | explainer |
| Animated Chart (also "data visualization") | `educational.chart-story` `look=paper` | data |
| Animated Route Map | `social.route-story` `look=atlas` | journey |

### Looks for directed films

Ten looks for films told in shots ([directed films](directed-films.md)). Each sets
four colour schemes, type, a moving background, how props are drawn, how words
arrive and how shots change.

| Style | Template and input | Narrative |
|---|---|---|
| Cinematic Dark | `social.directed-promo`, `educational.directed-explainer`, `social.myth-buster` `look=cinematic-dark` | promo, explainer |
| Poster Colour Block | `social.directed-promo`, `educational.directed-explainer`, `social.myth-buster` `look=color-block` | promo, explainer |
| Editorial Light | `social.directed-promo`, `educational.directed-explainer`, `social.myth-buster` `look=editorial-light` | promo, explainer |
| Paper and Print | `social.directed-promo`, `educational.directed-explainer`, `social.myth-buster` `look=paper-print` | promo, explainer |
| Retro Analog | `social.directed-promo`, `educational.directed-explainer`, `social.myth-buster` `look=retro-analog` | promo, explainer |
| Brutalist Mono | `social.directed-promo`, `educational.directed-explainer`, `social.myth-buster` `look=brutalist-mono` | promo, explainer |
| Pastel Playful | `social.directed-promo`, `educational.directed-explainer`, `social.myth-buster` `look=pastel-playful` | promo, explainer |
| Luxury Dark | `social.directed-promo`, `educational.directed-explainer`, `social.myth-buster` `look=luxury-dark` | promo, explainer |
| Flat Pop | `social.directed-promo`, `educational.directed-explainer`, `social.myth-buster` `look=flat-pop` | promo, explainer |
| Grainy Gradient | `social.directed-promo`, `educational.directed-explainer`, `social.myth-buster` `look=grainy-gradient` | promo, explainer |

Motion comics are Comic Panels. Animated Chart is 16:9 and 9:16 only (its
template has no square format); everything else is 16:9, 9:16 and 1:1. A style
names a look, not a story: Whiteboard draws an explainer and a set of numbers, and
the narrative is the template's.

The counter looks are new code in `scene.stat-reveal` 0.3.0. Swiss hangs
flush-left type on a visible column grid with beat numbers (`01 / 03`). Editorial
sets light serif figures, italic labels and hairline rules. Whiteboard and
chalkboard write the count in the stroke font: the number counts in place and
lands on its exact value, units are written on with the pen, a loop circles the
number, a hatched box fills only for a share of a stated whole, and a felt
eraser wipes the board for the next number. The board surfaces and pens are
shared with the sketch explainer in `vg-draw/board.js`, which also adds the ruled
notebook page.

The other eight are existing recipes that had no style entry.

Described only, with their limits stated: photographed stop motion, full
hand-drawn animation, rotoscope, object animation, tilt-shift miniature,
isometric pixel world, toy-brick miniature, cut-paper infographic, animated
infographic, live dashboard, split-screen comparison, collage motion, archival
documentary, watercolour storybook and isometric vector.

## Truthfulness

Every style carries an `emulation` statement, shown in the CLI JSON, MCP, Studio
and the gallery. Clay, paper, cardboard, puppets, woodcut and film looks here are
**code simulations**: do not describe them as photographed craft, stop motion,
archival or period material. `production: physical` marks a technique that needs
a real shoot; validation refuses to attach a code recipe to it.

## What has and has not been checked

Automated: every implementation and fallback exists; the shared rig never jumps a
joint and keeps its body layers in order; shadow-puppet and silhouette colours
contrast with their screens; both pixel looks stay on their whole-number grid;
stop-motion clay, sand and collage poses hold across frames; the comic looks end
on a three-panel page; counters end on the exact values in the counter-story,
Swiss and editorial looks, and hand-drawn counts are never final before they land
and are wiped before the next number; the longest slot copy of the style
templates fits in 16:9, 9:16 and 1:1, and so does the longest stat copy in the
board looks; stills repeat byte for byte on one machine, including every story
preset. Moving the board code into `vg-draw/board.js` left the four earlier
sketch looks, and the six earlier counter looks, byte for byte the same in 108
sampled stills.

Not automated and **not claimed**: whether a style looks good, reads comfortably
or suits an audience; flicker or photosensitivity safety (the silent-film look
keeps exposure wander small and offers `silent-film-steady`, but nothing has been
measured against a flash standard); accuracy of anything a person writes into a
slot. Those are human gates.

The typeset `commercial.stat-highlights` layout refuses extreme copy (long runs
of wide letters in the title or source) in 9:16 and 1:1, in every look except the
board looks. `check_inputs` reports it; shorten the copy.

Editorial uses Georgia when it is installed and DejaVu Serif otherwise, so its
figures differ between machines with different fonts.

## Performance

`seconds_per_output_second` in each recipe is a declared estimate, not a
guarantee. The 3D looks (Low-Poly Neon 3D, HD Pixel Sprite 3D, Cardboard
Diorama) use WebGL through Chromium's software rasteriser, run on the CPU without
needing a GPU, and are the slowest: expect several seconds of rendering per
second of video and per delivery format.

Measured once at 1080x1920 on a 20-core machine, picture only: the character
looks took 1.3 to 2.1 s per second of video and the puppet looks 1.5 to 3.0 s.
Film grain costs file size: the 18 s rubber-hose sample was about 14 MB, the
other new looks 2 to 6 MB.

The #14 looks, measured once end to end with `videogenome make --pipeline
procedural` (picture, procedural audio and mux) on the same machine, two or three
jobs at a time: the 13 s stat template took 36 to 42 s per format for Swiss,
editorial and chalkboard, and 83 s for whiteboard in all three formats; the 20 s
notebook explainer took 121 s for all three. Every loudness, true-peak and
no-dead-picture gate passed; files were 1.1 to 1.3 MB.

## Adding a style

1. Add `styles/<id>.json` following `schemas/style.schema.json`. Names (id, title,
   aliases) must be unique ignoring case and punctuation.
2. Point `implementations` at a recipe preset, or leave it empty and list a
   renderable `fallbacks` entry.
3. To make it `template` level, add the preset to a template's look enum and
   render and review every format the template lists.
4. For the gallery, map a new recipe to a narrative contract in
   `styles/gallery/content.json`, with extra `params`, or its own `sample` when
   its slots differ from the contract's (keep the invented garden subject).
5. Run `python -m tools.validate` and `python -m unittest tests.test_styles`.

Extra style directories can be added with `VIDEOGENOME_STYLE_PATH`.

## Rollout and compatibility

* Stage 1: the registry, 17 renderable starter styles and five described-only
  neighbours.
* Stage 2: neighbouring 2D and craft looks (#12, #13); drawn, data and
  motion-design looks (#14).
* Stage 3: human review of looks, comfort and audience fit; adjust presets.
* Stage 4: more characters, sets and diagram shapes; recipes for the
  described-only code styles.

Existing genomes, recipes, templates and jobs keep working without a style
entry: styles are a naming layer over recipe presets. Changes to be aware of:

* `character-story` moved from prompt level to template level.
* `social.character-story` and `social.puppet-story` are version 0.2.0 (new
  looks; the earlier looks draw the same pixels). A job pinned to 0.1.0 must
  update `template_version`.
* The name "origami" now finds Folded Paper Figure instead of Paper Craft.
* `commercial.stat-highlights` is version 0.4.0 (new `swiss`, `editorial`,
  `whiteboard` and `chalkboard` looks) and `educational.sketch-explainer` 0.2.0
  (new `notebook` look). Jobs pinned to an earlier version must update
  `template_version`; the earlier looks draw the same pixels.
* Styles may now tell `promo` and `journey` narratives as well. The style
  "Whiteboard Explainer" also renders numbers, so the name "whiteboard" with no
  template resolves to the sketch explainer first.
