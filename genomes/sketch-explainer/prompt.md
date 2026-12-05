# Authoring prompt: whiteboard and sketchnote explainer

Build an explainer that draws itself. Every mark is a stroke revealed by pen
length: lettering from a single-line vector font, simple line icons, loose loops,
bowed arrows and underlines, with a marker or chalk at the tip. Order the script
the way a presenter would draw it: heading, then each step as loop, drawing,
label, note, arrow, then the takeaway. Leave finished work on the board so the
viewer can re-read it, and give the last frame time to be read whole. Add a very
small hand jitter so lines are not plotted-straight, but never so much that
letters become ambiguous. Offer surfaces (whiteboard, sketchnote, chalkboard,
blueprint) as presets of one drawing script, not separate scripts.

Reuse recipes/_lib/vg-draw (strokes, fitting, icons, reveal). Do not imitate a
specific illustrator or channel. Steps, numbers, dates and citations come from
the user: never invent a data point or imply a link the source does not state.

**House rules.** `"timing": "clock"`; every on-screen string is a bounded param
and must fit or the page throws; layout from `W`, `H` and `unit` so 16:9, 9:16
and 1:1 work, with copy out of the top 12% and bottom 22% in 9:16; seeded
randomness only; no network; at least three finished presets. Sources become
`fill: "verbatim"` template slots.

**Checks.** Render each preset at 1080x1920 and 1920x1080 with copy at the
maximum lengths, look at the finished board and mid-draw frames, confirm the
loudness, true-peak and no-dead-picture gates pass.
