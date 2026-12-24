# Directed films, story arcs and the slideshow check

Most code-made videos fail the same way: a centred card, a fade, the next card.
Three parts of the repository work against that:

- **`scene.directed-film`**: a film written as a list of shots, each with its own
  composition and camera, in ten looks;
- **story arcs** (`arcs/`): the order of beats to start from, before any layout;
- **`videogenome critique`**: measures slideshow habits in any finished video.

They cover a slice of issue #18. [direction-map.md](direction-map.md) lists every
name in that issue and what exists for it, including what is missing.

## Three ways to make one

```bash
# 1. Fill a template from a brief
videogenome create social.directed-promo --style "Retro Analog" \
  --brief brief.txt --pipeline procedural-writer -o out/promo.mp4

# 2. Start from an arc and write the shots yourself
videogenome arcs                          # 14 arcs with their beats
videogenome arcs pas --film 24 > film.json
videogenome recipe scene.directed-film --preset luxury-dark --params film.json -o film.mp4

# 3. Check any video, whoever made it
videogenome critique film.mp4
```

| Template | Story | Length |
|---|---|---|
| `social.directed-promo` | a line, before and after, one feature, a short list, the name | 22 s |
| `educational.directed-explainer` | a question, a part, three stops, a number, the takeaway | 31 s |
| `social.myth-buster` | a question, the claim struck out, three reasons, the takeaway | 28 s |

Each offers all ten looks, an optional brand colour, and 16:9, 9:16 and 1:1.

## Any brief, without a template

```bash
videogenome film --pipeline procedural-writer --brief-file brief.txt -o out/film.mp4 --format all
videogenome film ... --storyboard-only              # see and edit the story first
videogenome film ... --arc origin-story --look luxury-dark   # you choose the story, the writer only writes
```

1. **Storyboard.** The writer picks 3 to 9 shots, gives each a role and a purpose,
   and chooses a look and a music energy. It writes no code, timing or copy. The
   checks: the sign-off comes last, no staging runs three times, number shots only
   for numbers the brief states, a brand name only if the brief contains it, and a
   length the shots can fill. Problems go back to the writer.
   A purpose must name something from the brief; one that does not goes back too.
2. **What the brief decides, code copies.** Small models paraphrase, so the number
   in a number shot, its unit and the words after it, the brand, and anything given
   as `Button: ...` or `Source: ...` are taken from the brief as written. `--set`
   changes any of them.
3. **Template.** `videogenome.direct.compose` turns the storyboard into a normal
   blueprint: typed slots with grounding rules, shot lengths, sound on every cut
   and beat, loudness targets and gates. The same storyboard gives the same
   template.
4. **Everything else is unchanged**: `fill`, the layout check in all three shapes,
   the render, the gates, the receipt and the review page.

If no storyboard passes, the arc the writer named is used instead and the output
says so. A brief that only describes the video ("make something cinematic") ends
`incomplete` (exit 4) before any model is asked. A model cannot refuse a brief that
says plenty: it is asked once more, then its complaint is set aside.

Agents do the same over MCP with `design_film`, which returns a template id for
`check_inputs` and `render`. In Studio, use *No template tells your story?* on the
front page; with a story arc chosen it works without any model.

**A composed template has been reviewed by nobody.** Its description, notes and
human gate say so. Turn one that works into a reviewed template by copying its
blueprint into `templates/`, adding copy examples and checking every format.

## The shot list

A shot has a `kind`, a relative `seconds` and the copy that kind needs:

| Kind | What the camera does |
|---|---|
| `statement` | reads the line close, then pulls back to the whole lockup |
| `question` | holds the question, then dives out through its mark |
| `object` | moves over a drawn prop while the copy sits beside it |
| `number` | counts up; a percentage fills a field of a hundred marks |
| `versus` | frames one side, crosses the edge to the other |
| `journey` | walks a route from stop to stop, then shows all of it |
| `stack` | bars slam down one by one |
| `correction` | a claim is struck out and the fact takes the frame |
| `signoff` | name, closing line, button and source |

`transition` overrides how a shot arrives (`cut`, `carry`, `iris`, `push`,
`slab`, `sheet`, `sweep`, `slip`). Without it the look alternates its own.
`camera: "still"` keeps one shot almost locked off. One small mark travels
through every shot, so the eye has a path across each cut.

The page refuses copy that cannot fit, and a shot too short to read (about
0.7 s plus one second for every 22 characters). Shorten the copy or give the
shot more time.

### Sound

Cue times depend on the shot lengths only, never on the look.
`videogenome.film.cues(shots, seconds)` lists every cut and every beat inside a
shot (`cross`, `land`, `strike`, `stop`, `bar`). A test compares it with the
browser's own list, and another checks the templates' tracks against it.

## Arcs

`arcs/<id>.json` gives typed beats with a job and a share of the time, what the
arc suits, what the brief has to supply, honest hooks and endings, and the
templates that tell it. Its level is derived: `template` when a template tells
it, otherwise `code`, because `--film` turns it into a shot list. The
placeholder copy in that list says what to write and is not for publishing. An
arc that does not fit the time is refused; a beat longer than 20 s is split.

Arcs are starting points. Nothing here has been measured to hold viewers.

## The slideshow check

`videogenome critique VIDEO [--json]` reads small grey frames, ten a second:

| Metric | Meaning | Finding |
|---|---|---|
| `mean_occupied_share` | share of the frame that carries any detail | `empty_frame` below 0.16 |
| `longest_still_seconds`, `still_share` | how long nothing visibly moves | `dead_hold` from 2.5 s |
| `recompositions`, `longest_take_seconds` | cuts and moves that replace most of the picture | `one_take` above 9 s and 60% of the video |
| `layout_variety` | how little the subject's place repeats | `same_layout` below 0.45 |

The findings are **advice**. A calm title, a slide deck or a locked-off
interview trips them on purpose, and a video can avoid all of them and still be
poor. The thresholds were set by looking at this repository's own samples; they
are not from audience research. The same figures go into every receipt and the
review page's "Pace and staging" section. No render fails because of them unless
a template attaches a check to a metric.

`videogenome recipe scene.directed-film --params` also comments on the shot list
itself: three stagings in a row that are the same, one showy transition used
everywhere, a sign-off that is not last.

## Limits

- Sixteen drawn props. They illustrate; they are never the product.
- No photographs, footage, characters or real interfaces inside a film.
- No match cuts between whole objects, no orbit or dolly zoom.
- Shading on props is painted on flat shapes, not 3D.
- Whether a film is good, on brand or true is for a person to decide.
