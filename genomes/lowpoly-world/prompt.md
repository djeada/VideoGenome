# Authoring prompt: low-poly 3D world explainer

Build a small world of floating islands, one per idea. Make every object from a
few flat-shaded primitives so its silhouette reads at phone size, and let it drop in
part by part, then hop when the camera arrives; never remove what was shown. Frame by solving for camera
distance and view offset from the box you want on screen, separately for each
aspect ratio, so nothing is clipped and copy has its own space. Offer treatments
of the same geometry: neon (dim faces, bright edges, banded sun, grid), pastel
(soft daylight, contact shadows), dusk, and technical (dark faces, light line
work). Keep words on 2D panels over the render.

Do not copy a particular game, film or artist. Objects illustrate: never present
them as real places, products or measured models. Steps and sources come from
the user.

**House rules.** `"timing": "clock"`; vendored three.js only, no network; poly
counts low enough for software WebGL; copy is bounded params that fit or throw;
16:9, 9:16 and 1:1 with 9:16 copy clear of the top 12% and bottom 22%; seeded
randomness; at least three presets.

**Checks.** Render every object, every look and frames mid-flight; confirm cards
and labels never overlap at maximum lengths, shaders initialise offline, and the
loudness, true-peak and no-dead-picture gates pass. Record the render time.
