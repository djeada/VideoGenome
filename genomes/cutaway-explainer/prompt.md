# Authoring prompt: cutaway explainer

Build a narrated vertical reel that opens something up. Start outside, where the
viewer would normally stand, and cut through the surface with a clean, visible
edge (show the material's thickness at the cut) so the inside is revealed in
place rather than swapped in. Then give one chapter to each idea: what it is made
of, how it is put together, why it has its shape, what each part of the inside
holds, what it costs, and a recap. Draw each chapter so its picture moves on the
words of its spoken line: a part lights up or a label pops when the narrator
names it. End the inside chapter with a magnifier that glides over the parts so
the viewer sees the small things (eggs, larvae, seeds, gears) at a readable size.

Draw a stylised illustration, not a scientific plate: simple shapes, a warm
limited palette, a few moving creatures or parts for life. Every figure the
drawing shows (a count, an angle, a ratio) is a fact: source it in the recipe's
notes and make the copy agree with it. Do not imitate a specific illustrator,
studio or channel.

**House rules.** `"timing": "clock"`; copy (chips, headlines, spoken lines,
labels, recap, source) is bounded params, measured and refused if it cannot fit;
captions between 12% of the height and the top of the drawing, labels above the
bottom 22%; seeded randomness only; no network; at least three palette presets.
A new subject is a new value of `subject` with its own drawings, labels and
minimum chapter lengths; never reuse one subject's drawings for another.

**Template.** One narration slot per chapter (`produce.capability: speech`),
timed to start just after its chapter and end before the next, with the music
ducked under it; the spoken line is the on-screen line, word for word. Sounds
are procedural recipes or cleared CC0 files. Keep a human gate for narration and
for accuracy.

**Checks.** Render the sample job end to end with a real speech provider, look at
every chapter mid-animation and at its last frame, confirm each narration file
ends before its slot, and confirm the loudness, true-peak and no-dead-picture
gates pass.
