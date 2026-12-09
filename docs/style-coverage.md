# Style coverage for the families of #11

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

## #12: Pixel art, illustrated 2D and character stories

16 names: 13 template, 3 prompt.

### Starter styles

| Name | Covered by | Level | Note |
|---|---|---|---|
| Dark Pixel Grunge | style `dark-pixel-grunge` | template |  |
| Pixel Art | style `pixel-art` | template |  |
| HD Pixel Sprite 3D | style `hd-pixel-sprite-3d` | template |  |
| Stick Figure Story | style `stick-figure-story` | template |  |
| Limited Animation | style `limited-animation` | template |  |

### Adjacent styles

| Name | Covered by | Level | Note |
|---|---|---|---|
| Hand-drawn cel animation | style `full-hand-drawn-animation` | prompt | Described only: frame-by-frame drawing is not simulated; limited animation is the nearest renderable look |
| Anime-inspired generic cel shading | style `anime-cel` | template |  |
| Comic panels | style `comic-panels` | template |  |
| Manga-style screentone | style `manga-screentone` | template |  |
| Vector / flat cartoon | style `flat-vector-cartoon` | template |  |
| Rubber-hose | style `rubber-hose` | template |  |
| Line art | style `line-art` | template |  |
| Rotoscope-inspired | style `rotoscope` | prompt | Needs rights-cleared source footage |
| Game cutscenes | style `game-cutscene` | template |  |
| Isometric pixel worlds | style `isometric-pixel-world` | prompt |  |

### Class

| Name | Covered by | Level | Note |
|---|---|---|---|
| Character micro-story genome (setup, conflict, payoff) | genome `character-story` | template |  |

## #13: Tactile craft, puppetry and stop motion

21 names: 17 template, 4 prompt.

### Starter styles

| Name | Covered by | Level | Note |
|---|---|---|---|
| Paper Cut-out Puppet | style `paper-cutout-puppet` | template |  |
| Cardboard Diorama | style `cardboard-diorama` | template |  |
| Hand Puppet Theatre | style `hand-puppet-theatre` | template |  |
| Colored Shadow Puppetry | style `colored-shadow-puppetry` | template |  |
| Stop-Motion Clay | style `stop-motion-clay` | template |  |
| Paper Craft | style `paper-craft` | template |  |

### Adjacent styles

| Name | Covered by | Level | Note |
|---|---|---|---|
| Collage | style `paper-collage` | template |  |
| Scrapbook | style `paper-collage` | template | An alias of paper collage |
| Felt and fabric | style `felt-and-fabric` | template |  |
| Embroidery | style `embroidery` | template |  |
| Origami | style `origami-figure` | template |  |
| Pop-up book | style `paper-craft` | template | Paper craft renders the pop-up explainer |
| Toy / brick-like miniatures | style `toy-brick-miniature` | prompt | Generic bricks only; no brand assets |
| Object animation | style `object-animation` | prompt |  |
| Sand animation | style `sand-animation` | template |  |
| Silhouette theatre | style `silhouette-theatre` | template |  |
| Miniature / tilt-shift | style `tilt-shift-miniature` | prompt |  |
| Cut-paper infographics | style `cut-paper-infographic` | prompt |  |

### Classes

| Name | Covered by | Level | Note |
|---|---|---|---|
| Paper explainer | genome `paper-craft` | template |  |
| Miniature character and scene story | genome `diorama-story` | template |  |
| Puppet performance | genome `puppet-theatre` | template |  |

## #14: Whiteboard, sketchnote, counters and motion design

25 names: 20 template, 5 prompt.

### Starter styles

| Name | Covered by | Level | Note |
|---|---|---|---|
| Minimal Counter Story | style `minimal-counter-story` | template |  |
| Whiteboard Explainer | style `whiteboard-explainer` | template |  |
| Sketchnote | style `sketchnote` | template |  |

### Adjacent styles

| Name | Covered by | Level | Note |
|---|---|---|---|
| Chalkboard | style `chalkboard` | template |  |
| Notebook | style `notebook-doodle` | template |  |
| Blueprint / technical drawing | style `blueprint` | template |  |
| Infographic | style `animated-infographic` | prompt |  |
| Animated maps | style `animated-route-map` | template |  |
| Motion comics | style `motion-comics` | prompt |  |
| Kinetic typography | style `kinetic-typography` | template |  |
| Editorial typography | style `editorial-typography` | template |  |
| Swiss / grid design | style `swiss-grid` | template |  |
| Minimalist geometric graphics | style `minimal-geometric-motion` | template |  |
| Collage motion | style `collage-motion` | prompt |  |
| Dashboard / data visualization | style `live-dashboard` | prompt | Values must be supplied; nothing is invented |
| UI microinteractions | style `ui-microinteractions` | template |  |
| Icon-based explainers | style `icon-flow-diagram` | template |  |
| Split-screen comparisons | style `split-screen-comparison` | prompt |  |
| Diagram-driven storytelling | style `icon-flow-diagram` | template |  |

### Classes

| Name | Covered by | Level | Note |
|---|---|---|---|
| Whiteboard / sketchnote explainer | genome `sketch-explainer` | template |  |
| Multi-stat counter narrative | genome `stat-reveal` | template |  |
| Chart story | genome `chart-story` | template |  |
| History timeline | genome `history-timeline` | template |  |
| How it works | genome `how-it-works` | template |  |
| Kinetic type | genome `kinetic-type` | template |  |

## #15: Stylized 3D, procedural worlds and mixed media

23 names: 10 template, 2 code, 11 prompt.

### Starter styles

| Name | Covered by | Level | Note |
|---|---|---|---|
| Low-Poly Neon 3D | style `low-poly-neon-3d` | template |  |
| HD Pixel Sprite 3D | style `hd-pixel-sprite-3d` | template |  |
| Cardboard Diorama | style `cardboard-diorama` | template |  |

### Adjacent styles

| Name | Covered by | Level | Note |
|---|---|---|---|
| Low-poly pastel | style `low-poly-pastel` | template |  |
| Isometric miniatures | style `isometric-miniature` | prompt | Isometric vector art renders as `isometric-vector` |
| Voxel worlds | style `voxel-world` | prompt |  |
| Wireframe | style `low-poly-technical` | template | Line work over the same geometry; not an engineering drawing |
| Hologram / HUD | style `hologram-hud` | prompt |  |
| Toon / cel shading | style `toon-shaded-3d` | prompt |  |
| Stylized clay | style `stylized-clay-3d` | prompt |  |
| Smooth stylized 3D | style `soft-3d` | prompt |  |
| Product CGI | genome `product-hero-3d` | template | A stylised stand-in, not the real product |
| Photorealistic 3D where supported | genome `product-turntable` | template | Only from your own 3D model; no photorealism is claimed for generated scenes |
| Abstract generative geometry | recipe `visual.dot-wave` | code |  |
| Particle systems | style `particle-system` | prompt |  |
| Fluid-like motion | recipe `visual.flow-lines` | code | Looks fluid but is not a fluid simulation |
| Scientific / technical visualization | style `scientific-visualization` | prompt |  |
| Exploded views | style `exploded-view` | prompt |  |
| Architectural flythroughs | style `architectural-flythrough` | prompt |  |
| Physics-based motion | genome `physics-sim` | prompt |  |
| 2.5D multiplane compositing | style `cardboard-diorama` | template | Parallax layers; `diorama-story` is the template |

### Classes

| Name | Covered by | Level | Note |
|---|---|---|---|
| Neon low-poly scene and object/world explainer (illustrative and technical variants) | genome `lowpoly-world` | template |  |
| Cinematic 3D world | genome `cinematic-3d` | template |  |

## #16: Vintage, cinematic, documentary and editorial looks

25 names: 13 template, 12 prompt.

### Starter styles

| Name | Covered by | Level | Note |
|---|---|---|---|
| Woodcut Print | style `woodcut-print` | template |  |
| Silent Film | style `silent-film` | template | `silent-film-steady` removes flicker |

### Adjacent styles

| Name | Covered by | Level | Note |
|---|---|---|---|
| Etching | style `etching` | prompt |  |
| Lithograph | style `lithograph` | prompt |  |
| Ink wash | style `ink-wash` | template |  |
| Watercolor | style `watercolour-draw-on` | template |  |
| Painterly animation | style `impasto-oil` | template | Also gouache and dry brush |
| Noir | style `film-noir` | prompt |  |
| Expressionist silhouettes | style `expressionist-silhouettes` | prompt |  |
| Archival newsreel | style `archival-documentary` | prompt | Must not present generated material as authentic footage |
| Retro VHS / analog | style `vhs-home-video` | prompt |  |
| Film-grain / 16mm-inspired | style `film-grain-16mm` | prompt |  |
| Documentary naturalism | genome `stock-documentary` | template | Open footage with provenance; no staged material presented as evidence |
| Handheld / lo-fi UGC | genome `ugc-testimonial` | template |  |
| Cinematic advertising | genome `cinematic-product-reveal` | template |  |
| Fashion editorial | style `fashion-editorial` | prompt |  |
| Product macro | style `product-macro` | prompt |  |
| Music-video montage | genome `beat-visualizer` | template | Partial: a tempo-synced visualizer, not a footage montage |
| Talking head plus B-roll | genome `ugc-testimonial` | template | Partial: a vertical testimonial; B-roll comes from `stock-documentary` |
| Found-footage aesthetic | style `archival-documentary` | prompt | An alias; must not be presented as found footage |
| Screen recordings mixed with graphics | genome `software-walkthrough` | template |  |
| Split-screen | style `split-screen-comparison` | prompt |  |
| Photo essay / Ken Burns | style `photo-essay-ken-burns` | prompt |  |

### Classes

| Name | Covered by | Level | Note |
|---|---|---|---|
| Silent-film micro-story | genome `character-story` | template | Preset `silent-film` |
| Woodcut historical explainer | genome `woodcut-history` | template |  |
