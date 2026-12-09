# Claude Drawing inventory (#19): where each of the 83 styles stands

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

**83 names mapped:** 34 template, 49 prompt.

## Ink & paint (9)

| Upstream | Style | Level | Note |
|---|---|---|---|
| Ink wash | `ink-wash` | template |  |
| Watercolour | `watercolour-draw-on` | template |  |
| Impasto oil | `impasto-oil` | template |  |
| Retro gouache | `gouache` | template | Landscapes only; upstream is a portrait style |
| Pen & wash | `pen-and-wash` | template |  |
| Jiangnan garden | `jiangnan-garden` | prompt |  |
| Dry-brush blocks | `dry-brush-blocks` | template |  |
| Oil-pastel portrait | `oil-pastel` | template | Landscapes only; upstream is a portrait style |
| Sunlit greenery | `sunlit-greenery` | prompt |  |

## Pencil, pen & pastel (8)

| Upstream | Style | Level | Note |
|---|---|---|---|
| Coloured pencil | `coloured-pencil` | template |  |
| Graphite pencil | `graphite-pencil` | template |  |
| Children's crayon | `childrens-crayon` | template |  |
| Ballpoint doodle | `notebook-doodle` | template | Same style as the sketchbook doodle |
| Continuous line art | `line-art` | template | Nearest; not a single unbroken line |
| Sketchbook doodle | `notebook-doodle` | template |  |
| Pastel vignette | `pastel-vignette` | prompt |  |
| Hatched nocturne | `hatched-nocturne` | prompt |  |

## Picture books & illustration (12)

| Upstream | Style | Level | Note |
|---|---|---|---|
| Anime | `anime-cel` | template |  |
| Hand-drawn cartoon | `full-hand-drawn-animation` | prompt |  |
| Flat vector | `flat-vector-cartoon` | template |  |
| Storybook animation | `watercolour-storybook` | prompt |  |
| Blue picture book | `blue-picture-book` | prompt |  |
| Twilight storybook | `twilight-storybook` | prompt |  |
| Warm pencil storybook | `warm-pencil-storybook` | prompt |  |
| Colour town | `colour-town` | prompt |  |
| Poetic Halloween | `poetic-halloween` | prompt |  |
| Flat spot illustration | `flat-spot-illustration` | prompt |  |
| Grainy picture book | `grainy-picture-book` | prompt |  |
| Dreamy hills | `dreamy-hills` | prompt |  |

## Print & poster (12)

| Upstream | Style | Level | Note |
|---|---|---|---|
| Ukiyo-e woodblock | `ukiyo-e-woodblock` | prompt |  |
| Linocut | `woodcut-print` | template | Alias of the woodcut look |
| Cyanotype | `cyanotype` | template |  |
| Letterpress poster | `letterpress-poster` | prompt |  |
| Soviet constructivism | `constructivist` | template |  |
| Bauhaus geometric | `bauhaus-geometric` | prompt |  |
| Art Deco | `gilded-deco` | template |  |
| Pop silkscreen | `pop-silkscreen` | prompt |  |
| Golden-age comic | `comic-panels` | template |  |
| Editorial (risograph) | `riso-editorial` | prompt |  |
| Stencil graffiti | `stencil-graffiti` | prompt |  |
| Blueprint | `blueprint` | template |  |

## Paper, thread & clay (8)

| Upstream | Style | Level | Note |
|---|---|---|---|
| Paper collage | `paper-collage` | template |  |
| Newspaper collage | `newsprint-collage` | template |  |
| Sticker collage x receipt | `sticker-receipt-collage` | prompt |  |
| Silhouette | `silhouette-theatre` | template |  |
| Stop-motion clay | `stop-motion-clay` | template |  |
| Cross-stitch | `cross-stitch` | template |  |
| Embroidered patches | `embroidery` | template |  |
| Perler beads | `perler-beads` | prompt |  |

## Ancient & historic (10)

| Upstream | Style | Level | Note |
|---|---|---|---|
| Egyptian tomb painting | `egyptian-tomb-painting` | prompt |  |
| Shadow puppetry | `colored-shadow-puppetry` | template |  |
| Cave painting | `cave-painting` | prompt |  |
| Petroglyph | `petroglyph` | prompt |  |
| Greek black-figure vase | `greek-black-figure` | prompt |  |
| Roman mosaic | `mosaic` | template | Mosaic of invented landscapes, not Roman |
| Stained glass | `stained-glass` | template |  |
| Illuminated manuscript | `illuminated-manuscript` | prompt |  |
| Leonardo codex | `renaissance-codex` | prompt | Named for the period, not a person |
| Delft tiles | `delft-tiles` | prompt |  |

## Retro tech & screens (12)

| Upstream | Style | Level | Note |
|---|---|---|---|
| Pixel art | `pixel-art` | template |  |
| 1-bit paint program | `one-bit-paint` | prompt |  |
| Green-screen CRT | `green-screen-crt` | prompt |  |
| ASCII art (line printer) | `ascii-line-printer` | prompt |  |
| Low poly | `low-poly-neon-3d` | template |  |
| Retro synthwave | `retro-synthwave` | prompt |  |
| VHS home video | `vhs-home-video` | prompt |  |
| Cyberpunk | `cyberpunk-neon` | prompt |  |
| 1930s rubber hose | `rubber-hose` | template |  |
| Vintage instrument panel | `instrument-panel` | prompt |  |
| Thermal camera | `thermal-camera` | prompt |  |
| X-ray | `x-ray` | prompt |  |

## 3D, UI & diagrams (12)

| Upstream | Style | Level | Note |
|---|---|---|---|
| Soft 3D | `soft-3d` | prompt |  |
| Isometric 2.5D | `isometric-vector` | prompt |  |
| Aurora glass | `aurora-glass` | prompt |  |
| Shape morph | `shape-morph` | prompt |  |
| Pastel UI | `pastel-ui` | prompt |  |
| Obsidian-style notes UI | `notes-app-ui` | prompt | Generic notes interface; no affiliation |
| Canvas board | `canvas-board` | prompt |  |
| Flexoki-style paper | `warm-paper-ui` | prompt | Original warm palette, not a copy of any scheme |
| Lab notebook x stickers | `lab-notebook-stickers` | prompt |  |
| Exam grading | `exam-grading` | prompt |  |
| Overlay sheets | `overlay-sheets` | prompt |  |
| Chalkboard | `chalkboard` | template |  |
