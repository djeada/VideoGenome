# Authoring prompt: puppet and craft story

Build a short micro-story performed by a puppet that looks made by hand, drawn
entirely in code. Pick one material and commit to it: jointed paper with brass
pins, coloured shadow puppets on a backlit screen, felt in a curtained booth,
clay, stitching, torn collage, black silhouette, sand or folded paper (see
recipes/_lib/vg-story/craft.js for how each is built). Separate the performance from the painting: poses, timing and an ordered
back-to-front list of shapes come from one rig (see recipes/_lib/vg-story), and
the material only decides how a shape is filled, textured, lit and shadowed.
Anchor textures to the shape they fill so they never swim. Hold poses at a low
cadence independent of the output frame rate, keep joints connected through
every transition, and light the stage so the character separates from the set.
Three beats (setup, trouble, payoff) with anticipation and a settle, one short
caption each, and a sign-off.

Never describe the result as photographed puppetry, paper craft or stop motion:
it is an emulation. Avoid imitating existing puppet characters or brick brands.

**House rules.** `"timing": "clock"` with the `vg-scene` toolkit; every on-screen
string is a bounded param drawn with `fillText` and fitted with `vg.fit` (throw
when it cannot fit); layout from `W`, `H` and `unit` so 16:9, 9:16 and 1:1 work;
seeded randomness only; no network; at least three finished presets. Names and
approved closing lines become `fill: "verbatim"` template slots.

**Checks.** Render each preset at 1080x1920 and 1920x1080, build contact sheets
every 1-1.5 s and look for broken layer order, detached joints, unreadable
captions and weak silhouette contrast; render twice and compare; confirm the
loudness, true-peak and no-dead-picture gates pass.
