# Direction, story and motion (#18): what exists and what does not

Issue #18 collects creative grammars from two public projects, Bang Motion and
Vox Director. This page maps the names it lists to what VideoGenome has. It was
written from the issue's text: the upstream pipelines were not run, and none of
their code, scripts, palettes or artwork is copied. Upstream claims about what
holds viewers are treated as defaults to try, not as findings.

`template` renders from a filled template, `code` from a recipe or a film
skeleton, `prompt` is described only, `missing` has nothing yet. **Partial**
means something renders but covers less than the name suggests; the note says
what is left out.

**76 names mapped:** 35 template, 11 code, 16 partial, 2 prompt, 12 missing.

## Look directions

| Name in the issue | Here | Level | Note |
|---|---|---|---|
| Cinematic dark | style `cinematic-dark` | template |  |
| Poster color-block | style `poster-colour-block` | template |  |
| Editorial light | style `editorial-light` | template |  |
| Paper & print | style `paper-and-print` | template |  |
| Retro / analog | style `retro-analog` | template |  |
| Brutalist mono | style `brutalist-mono` | template |  |
| Pastel playful | style `pastel-playful` | template |  |
| Luxury dark | style `luxury-dark` | template |  |
| Flat pop with photos | style `flat-pop` | template, **partial** | without the photographs, which need supplied and cleared files |
| Grainy gradient | style `grainy-gradient` | template |  |

## Narrative arcs

| Name in the issue | Here | Level | Note |
|---|---|---|---|
| hook_payoff | arc `hook-payoff` | template |  |
| pas | arc `problem-agitate-solve` | code |  |
| bab | arc `before-after-bridge` | template |  |
| aida | arc `attention-interest-desire-action` | template |  |
| storybrand | arc `guide-and-hero` | code |  |
| how_it_works | arc `how-it-works` | template |  |
| timeline | arc `dated-timeline` | template |  |
| man_in_hole | arc `fall-and-rise` | template |  |
| story_spine | arc `because-of-that` | code |  |
| origin | arc `origin-story` | code |  |
| myth_buster | arc `myth-and-fact` | template |  |
| listicle | arc `numbered-list` | template |  |
| three_act | arc `three-acts` | template |  |
| story_circle | arc `there-and-back` | code |  |

## Opener concepts

| Name in the issue | Here | Level | Note |
|---|---|---|---|
| One continuous shot | genome `motion-showreel` | template, **partial** | one unbroken morph, but abstract: it carries no story |
| Pure typography | genome `kinetic-type` | template |  |
| Problem, then gone | arc `problem-agitate-solve` | code |  |
| Before / after | arc `before-after-bridge` | template |  |
| Journey inside UI | genome `feature-launch` | template, **partial** | a stylised window, never a real interface |
| Product macro | genome `product-hero-3d` | template, **partial** | a stand-in product, one close move |
| Object metaphor | none | missing | needs a prop that stands for the idea and changes with it |
| Living number | genome `stat-reveal` | template |  |
| One feature fully demonstrated | genome `software-walkthrough` | template, **partial** | needs your genuine recording |
| Diegetic question and answer | genome `directed-film` | template, **partial** | the question fills the frame; it is not part of a depicted world |
| Rhythmic collage | genome `collage-story` | template |  |
| Logo as stage | none | missing | needs a supplied logo shape to stage scenes in |
| Object relay | genome `directed-film` | template, **partial** | one small mark changes role from shot to shot; whole objects do not morph |
| Brand system showcase | genome `motion-showreel` | template |  |
| Claim, how, result | genome `directed-film` | template, **partial** | can be written as a shot list; no template locks it yet |
| Living UI ecosystem | none | missing | needs a richer set of drawn interface parts |
| Flat pop with photos | style `flat-pop` | template, **partial** | without photographs |
| Through gradient shapes | style `grainy-gradient` | template, **partial** | the ground is there; the camera does not fly through shapes |
| Product tour with claims | genome `feature-launch` | template |  |

## Explainer modes

| Name in the issue | Here | Level | Note |
|---|---|---|---|
| Continuous action | none | missing | needs a persistent hero in a flowing world |
| Cartoon collage | genome `collage-story` | template |  |
| Visual journalism | genome `stock-documentary` | template, **partial** | archive clips and captions; no dashed annotations or source tags on the picture |
| White catalog | none | missing | needs photo cut-outs on a white grid |
| Vintage sketch | style `etching` | prompt |  |
| Cartoon stage | genome `character-story` | template, **partial** | one character and one stage at a time |

## Object rendering families

| Name in the issue | Here | Level | Note |
|---|---|---|---|
| Flat solid | recipe `scene.directed-film` | code | family `flat` |
| Flat with coloured dots | recipe `scene.directed-film` | code | family `dots` |
| Soft 3D / clay | recipe `scene.directed-film` | code, **partial** | family `soft`: shading painted on flat shapes, not 3D |
| Glossy 3D | genome `product-hero-3d` | template |  |
| Glass / glowing orb | recipe `scene.directed-film` | code, **partial** | family `glow`: lit outlines; no refraction |
| Isometric | style `isometric-vector` | prompt |  |
| Realistic metal / marble | recipe `scene.directed-film` | code, **partial** | family `metal`: gradients on flat shapes, no marble |
| Dark neon outline | recipe `scene.directed-film` | code | family `glow` |
| Flat character illustration | genome `character-story` | template |  |

## Collage themes

| Name in the issue | Here | Level | Note |
|---|---|---|---|
| american-retro | style `american-retro` | template |  |
| swiss-modern | style `swiss-modern-collage` | template |  |
| punk-zine | style `punk-zine` | template |  |
| soviet-constructivist | style `constructivist` | template |  |
| wpa-propaganda | none | missing | a poster aesthetic from the 1930s; no entry yet |
| 70s-groovy | style `seventies-groovy` | template |  |
| chinese-ink | style `ink-wash` | template, **partial** | as a painted story, not as a collage theme |
| atomic-age | style `atomic-age` | template |  |
| newsprint-editorial | style `newsprint-collage` | template |  |
| gilded-deco | style `gilded-deco` | template |  |

## Camera and transitions

| Name in the issue | Here | Level | Note |
|---|---|---|---|
| Static, push-in, pull-out, pan, tilt, element-led focus, parallax | recipe `scene.directed-film` | code | `camera: still` nearly locks a shot off |
| Hard cut, object crossing the lens, light leak, shape mask, whip with blur, depth push | recipe `scene.directed-film` | code | as `cut`, `slab`, `sweep`, `iris`, `carry` and `push`; also `sheet` and `slip` |
| Match cuts between objects, UI and device transitions, flat to 3D | none | missing | not built |
| Orbit, dolly zoom, crane and roll | none | missing | not built for flat scenes; the three.js scenes have their own cameras |

## Production paths

| Name in the issue | Here | Level | Note |
|---|---|---|---|
| Layered collage from a supplied poster (cut-outs, clean plate, keyframed layers) | none | missing | not built |
| Presenter restyling, host mode, A-roll and C-roll | none | missing | needs supplied footage, consent and a provider |
| Three-concept approval and look bake-off in Studio | none | missing | the parts exist (`arcs`, style gallery, Studio compare); the approval flow does not |
| After Effects export | none | missing | not built |
