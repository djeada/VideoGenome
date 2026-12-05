// vg-story/rig: one three-beat story, one character, any material (MIT).
//
// Narrative and acting live here; looks live in the renderers. `timeline` splits a
// programme into title, setup, conflict, payoff and sign-off; `act` returns the
// character's pose and the props at any instant; `humanParts` / `puppetParts`
// turn that into an ordered (back to front) list of plain shapes that a stick,
// pixel, cel, paper, shadow, felt or clay renderer paints its own way.
//
// Units are character heights: origin on the ground, +x right, +y down (canvas
// convention), so a standing character spans y = 0 (feet) to about y = -1.
// Angles are radians from "straight down", positive towards +x.

import { clamp, lerp, rng } from "../vg-scene/vg-scene.js";

export const BONES = { thigh: 0.19, shin: 0.19, torso: 0.25, neck: 0.03, head: 0.17, upper: 0.18, fore: 0.17 };
export const PROBLEMS = ["rain", "wall", "tangle", "dark"];
export const GOALS = ["idea", "trophy", "sprout", "heart"];

const smooth = (x) => x * x * (3 - 2 * x);
const span = (u, a, b) => smooth(clamp((u - a) / (b - a)));

// ---- timeline ------------------------------------------------------------------------
export function timeline(duration) {
  const intro = clamp(duration / 9, 1.4, 2.4), outro = clamp(duration / 7.5, 1.8, 3.0);
  const beat = (duration - intro - outro) / 3;
  if (beat < 2.4) throw new Error(`character story: ${duration}s is too short for three beats (needs about 11 s)`);
  const segments = [{ name: "title", start: 0, len: intro }];
  ["setup", "conflict", "payoff"].forEach((name, i) => segments.push({ name, index: i, start: intro + i * beat, len: beat }));
  segments.push({ name: "end", start: duration - outro, len: outro });
  return {
    intro, outro, beat, segments,
    at(t) {
      const seg = segments.find((s) => t < s.start + s.len) || segments[segments.length - 1];
      const local = t - seg.start;
      return { ...seg, local, u: clamp(local / seg.len) };
    },
  };
}

// Held drawings: quantise time to `fps` poses a second, independent of the output frame rate.
export const hold = (t, fps) => (fps > 0 ? Math.floor(t * fps + 1e-6) / fps : t);

// ---- poses ----------------------------------------------------------------------------
const BASE = {
  x: 0, lift: 0, squash: 1, lean: 0, head: 0, facing: 1,
  aL: [-0.35, 0.25], aR: [0.35, -0.25], lL: [-0.12, 0.04], lR: [0.12, -0.04],
  brow: 0, look: 0, mouth: "smile",
};
const pose = (over) => ({ ...BASE, ...over });

const IDLE = pose({});
const WAVE = pose({ aR: [2.45, 0.35], head: 0.1, mouth: "grin" });
const HOPE = pose({ aL: [-0.7, 1.7], aR: [0.7, -1.7], head: -0.14, look: 0.8, brow: 0.5, mouth: "smile" });
const STARTLE = pose({ aL: [-2.3, -0.5], aR: [2.3, 0.5], lL: [-0.28, 0.1], lR: [0.28, -0.1], squash: 1.07, brow: 1, mouth: "open" });
const SLUMP = pose({ lean: 0.22, head: 0.42, aL: [0.12, 0.06], aR: [0.3, 0.08], squash: 0.95, brow: -0.8, mouth: "frown" });
const STRUGGLE = {
  rain: pose({ lean: 0.12, head: 0.2, aL: [-2.35, -1.5], aR: [2.35, 1.5], squash: 0.93, brow: -1, mouth: "frown", lL: [-0.2, 0.1], lR: [0.2, -0.1] }),
  wall: pose({ x: 0.12, lean: 0.42, head: -0.1, aL: [1.3, 0.2], aR: [1.55, 0.15], lL: [-0.62, 0.1], lR: [0.25, -0.55], brow: -1, mouth: "flat" }),
  tangle: pose({ x: -0.02, lean: -0.32, head: 0.15, aL: [1.5, -0.1], aR: [1.75, -0.15], lL: [0.5, -0.1], lR: [-0.2, -0.05], brow: -1, mouth: "flat" }),
  dark: pose({ lean: 0.05, head: -0.05, aL: [0.6, 1.2], aR: [1.45, 0.1], lL: [-0.22, 0.15], lR: [0.22, -0.15], brow: -0.5, mouth: "open", look: -0.8 }),
};
const IDEA = pose({ head: -0.18, aR: [2.9, 0.15], aL: [-0.5, 0.7], squash: 1.03, brow: 1, mouth: "open", look: 0.6 });
const CROUCH = pose({ squash: 0.8, lean: 0.18, aL: [-1.0, -0.2], aR: [-0.6, -0.2], lL: [-0.55, 0.9], lR: [0.7, -0.9], brow: 0.3, mouth: "flat" });
const LEAP = pose({ lift: 0.3, squash: 1.12, aL: [-2.65, -0.15], aR: [2.65, 0.15], lL: [-0.5, 0.55], lR: [0.55, -0.65], brow: 1, mouth: "grin" });
const LAND = pose({ squash: 0.84, aL: [-1.5, -0.3], aR: [1.5, 0.3], lL: [-0.5, 0.8], lR: [0.5, -0.8], brow: 0.6, mouth: "grin" });
const HOLD_UP = pose({ aL: [-2.5, -0.45], aR: [2.5, 0.45], head: -0.05, squash: 1.02, brow: 0.8, mouth: "grin" });

const NUMERIC = ["x", "lift", "squash", "lean", "head", "brow", "look"];
function mixPose(a, b, k) {
  const out = { facing: k < 0.5 ? a.facing : b.facing, mouth: k < 0.5 ? a.mouth : b.mouth };
  for (const key of NUMERIC) out[key] = lerp(a[key], b[key], k);
  for (const limb of ["aL", "aR", "lL", "lR"]) out[limb] = [lerp(a[limb][0], b[limb][0], k), lerp(a[limb][1], b[limb][1], k)];
  return out;
}
// Keys are [time 0..1, pose]; times ascend and the first is 0.
function track(keys, u) {
  let i = 0;
  while (i < keys.length - 1 && u >= keys[i + 1][0]) i++;
  if (i === keys.length - 1) return mixPose(keys[i][1], keys[i][1], 0);
  const [t0, a] = keys[i], [t1, b] = keys[i + 1];
  return mixPose(a, b, smooth(clamp((u - t0) / (t1 - t0))));
}

// A walk cycle laid over a pose; `stride` is 0 (standing) to 1 (full walk), `phase` in steps.
function walk(base, phase, stride) {
  const s = Math.sin(phase * Math.PI), c = Math.cos(phase * Math.PI);
  const gait = {
    ...base,
    lL: [0.55 * s, -0.55 * Math.max(0, c)], lR: [-0.55 * s, -0.55 * Math.max(0, -c)],
    aL: [-0.45 * s, 0.45], aR: [0.45 * s, 0.35],
    lift: 0.025 * Math.abs(c), lean: 0.07,
  };
  return mixPose(base, gait, stride);
}

// ---- the performance -------------------------------------------------------------------
export const HOME = -0.05;   // where the character stands once on stage
const START = -0.62;

// `segment` is timeline.at(t); returns the pose plus prop state for this instant.
export function act(segment, { problem = "rain", goal = "idea" } = {}) {
  if (!PROBLEMS.includes(problem)) throw new Error(`character story: unknown problem "${problem}"`);
  if (!GOALS.includes(goal)) throw new Error(`character story: unknown goal "${goal}"`);
  const { name, u, local, len } = segment;
  const at = (p, x) => ({ ...p, x: x + p.x });
  const struggle = STRUGGLE[problem];
  const state = {
    problem, goal,
    thought: 0,      // thought bubble with the goal, 0..1
    trouble: 0,      // problem has arrived, 0..1
    cleared: 0,      // problem overcome, 0..1
    held: 0,         // goal in the character's hands, 0..1
    spark: 0,        // "got it!" mark, 0..1
    party: 0,        // confetti, seconds since it burst (0 = none)
    talking: false,
  };
  let p;
  if (name === "title") {
    const wave = Math.sin(local * 9) * 0.28;
    p = at(local < len - 0.45 ? { ...WAVE, aR: [WAVE.aR[0], WAVE.aR[1] + wave] }
      : mixPose({ ...WAVE, aR: [WAVE.aR[0], WAVE.aR[1] + Math.sin((len - 0.45) * 9) * 0.28] }, IDLE, span(local, len - 0.45, len)), START);
  } else if (name === "setup") {
    const walking = 0.4;
    const travel = span(u, 0.02, walking);
    const stride = Math.min(span(u, 0, 0.08), 1 - span(u, walking - 0.08, walking + 0.02));
    p = u < walking + 0.02 ? walk(at(IDLE, lerp(START, HOME, travel)), local * 3.2, stride)
      : at(track([[0, IDLE], [walking + 0.02, IDLE], [walking + 0.2, HOPE], [0.86, HOPE], [1, IDLE]], u), HOME);
    state.thought = Math.min(span(u, walking + 0.08, walking + 0.22), 1 - span(u, 0.92, 1));
    state.talking = u > walking + 0.22 && u < 0.84;
  } else if (name === "conflict") {
    state.trouble = span(u, 0.0, 0.14);
    p = at(track([[0, IDLE], [0.08, IDLE], [0.18, STARTLE], [0.3, STARTLE], [0.44, SLUMP], [0.58, SLUMP],
      [0.72, struggle], [0.92, struggle], [1, SLUMP]], u), HOME);
    if (u > 0.72 && u < 0.92) {   // effort: a held tremble, not a new drawing every frame
      const shake = Math.sin(local * 26) * 0.012;
      p.x += shake; p.lean += shake * 2;
    }
  } else if (name === "payoff") {
    state.trouble = 1;
    state.spark = Math.min(span(u, 0.06, 0.14), 1 - span(u, 0.28, 0.36));
    p = at(track([[0, SLUMP], [0.1, IDEA], [0.24, IDEA], [0.32, CROUCH], [0.44, LEAP], [0.5, LEAP], [0.6, LAND],
      [0.72, HOLD_UP], [1, HOLD_UP]], u), HOME);
    state.cleared = span(u, 0.42, 0.62);
    state.held = span(u, 0.62, 0.74);
    state.party = u > 0.44 ? local - 0.44 * len : 0;
  } else {
    state.trouble = 1; state.cleared = 1; state.held = 1;
    const hop = Math.max(0, Math.sin(local * 5.5)) * (1 - span(u, 0.55, 0.8));
    p = at({ ...HOLD_UP, lift: hop * 0.07, squash: 1.02 - hop * 0.02 }, HOME);
    state.party = local + 2.2;
  }
  return { pose: p, state };
}

// Blinks: closed for ~0.13 s every few seconds, from the seed.
export function blinking(t, seed) {
  const r = rng(seed * 31 + 7);
  let next = 0.9 + r() * 1.4;
  while (next < t - 0.13) next += 2.0 + r() * 2.2;
  return t >= next && t < next + 0.13;
}

// ---- skeleton ---------------------------------------------------------------------------
const dir = (a, len) => [Math.sin(a) * len, Math.cos(a) * len];
const add = (p, v) => [p[0] + v[0], p[1] + v[1]];

// Joint positions. The lowest foot always rests on the ground before `lift`.
export function skeleton(p) {
  const B = BONES, f = p.facing;
  const leg = ([a, k]) => {
    const knee = dir(f * a, B.thigh), foot = add(knee, dir(f * (a + k), B.shin));
    return [knee, foot];
  };
  const [kneeL, footL] = leg(p.lL), [kneeR, footR] = leg(p.lR);
  const drop = Math.max(footL[1], footR[1]);
  const hip = [p.x, -drop - p.lift];
  const spine = Math.PI - f * p.lean;                       // "up", tipped forward by lean
  const scale = p.squash;
  const chest = add(hip, dir(spine, B.torso * scale));
  const neck = add(chest, dir(spine, B.neck));
  const head = add(neck, dir(Math.PI - f * (p.lean + p.head), B.head * 0.92 * (0.5 + scale / 2)));
  const shoulderL = add(chest, [-0.075, 0.025]), shoulderR = add(chest, [0.075, 0.025]);
  const arm = (shoulder, [a, e]) => {
    const elbow = add(shoulder, dir(f * a, B.upper)), hand = add(elbow, dir(f * (a + e), B.fore));
    return [elbow, hand];
  };
  const [elbowL, handL] = arm(shoulderL, p.aL), [elbowR, handR] = arm(shoulderR, p.aR);
  return {
    hip, chest, neck, head, shoulderL, shoulderR, elbowL, handL, elbowR, handR,
    hipL: add(hip, [-0.05, 0]), hipR: add(hip, [0.05, 0]),
    kneeL: add(add(hip, [-0.05, 0]), kneeL), footL: add(add(hip, [-0.05, 0]), footL),
    kneeR: add(add(hip, [0.05, 0]), kneeR), footR: add(add(hip, [0.05, 0]), footR),
  };
}

// ---- shapes ------------------------------------------------------------------------------
// {t: "cap", a, b, r} {t: "circ", p, r} {t: "ell", p, rx, ry, rot} {t: "poly", pts} {t: "line", pts, w}
// every shape has c (colour role), g (group) and optionally o: false (never outlined).
const cap = (a, b, r, c, g = "body", extra) => ({ t: "cap", a, b, r, c, g, ...extra });
const circ = (p, r, c, g = "body", extra) => ({ t: "circ", p, r, c, g, ...extra });
const ell = (p, rx, ry, c, g = "body", rot = 0, extra) => ({ t: "ell", p, rx, ry, rot, c, g, ...extra });
const poly = (pts, c, g = "body", extra) => ({ t: "poly", pts, c, g, ...extra });
const line = (pts, w, c, g = "body", extra) => ({ t: "line", pts, w, c, g, o: false, ...extra });
const arc = (cx, cy, rx, ry, from, to, steps = 8) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + (to - from) * (i / steps);
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });

export function faceParts(head, p, { r = BONES.head, closed = false, talk = null } = {}) {
  const out = [], f = p.facing, cx = head[0] + f * r * 0.12 + p.look * r * 0.1, cy = head[1] + p.head * r * 0.25;
  const eyeY = cy - r * 0.04, spread = r * 0.34;
  for (const side of [-1, 1]) {
    const ex = cx + side * spread;
    if (closed) out.push(line([[ex - r * 0.12, eyeY], [ex + r * 0.12, eyeY]], r * 0.09, "ink", "face"));
    else out.push(ell([ex, eyeY], r * 0.1, r * 0.14, "ink", "face", 0, { o: false }));
    const by = eyeY - r * 0.34 - Math.max(0, p.brow) * r * 0.12;
    const tilt = Math.min(0, p.brow) * side * r * 0.16;      // worried brows lift in the middle
    out.push(line([[ex - r * 0.15, by - tilt], [ex + r * 0.15, by + tilt]], r * 0.07, "ink", "face"));
  }
  const my = cy + r * 0.4, w = r * 0.32;
  const mouth = talk === null ? p.mouth : talk ? "open" : "flat";
  if (mouth === "open") out.push(ell([cx, my], w * 0.45, w * 0.6, "ink", "face", 0, { o: false }));
  else if (mouth === "grin") out.push(poly([[cx - w, my - r * 0.04], [cx + w, my - r * 0.04], ...arc(cx, my - r * 0.04, w, r * 0.3, 0, Math.PI).slice(1, -1)], "ink", "face", { o: false }));
  else if (mouth === "frown") out.push(line(arc(cx, my + r * 0.16, w * 0.8, r * 0.16, Math.PI * 1.1, Math.PI * 1.9), r * 0.08, "ink", "face"));
  else if (mouth === "flat") out.push(line([[cx - w * 0.6, my + r * 0.03], [cx + w * 0.6, my + r * 0.03]], r * 0.08, "ink", "face"));
  else out.push(line(arc(cx, my - r * 0.1, w * 0.85, r * 0.2, Math.PI * 0.18, Math.PI * 0.82), r * 0.08, "ink", "face"));
  return out;
}

// The articulated character, back to front.
export function humanParts(p, { closed = false, talk = null } = {}) {
  const s = skeleton(p), B = BONES, out = [];
  const wide = 2 - p.squash;                                 // squash widens, stretch narrows
  const limb = (a, b, c, d, r, colour, id) => [cap(a, b, r, colour, "body", { id: `${id}-1` }), cap(c, d, r * 0.88, colour, "body", { id: `${id}-2` })];
  out.push(...limb(s.shoulderL, s.elbowL, s.elbowL, s.handL, 0.036, "shirtShade", "armL"), circ(s.handL, 0.042, "skin", "body", { id: "handL" }));
  for (const [hipJ, knee, foot, id] of [[s.hipL, s.kneeL, s.footL, "legL"], [s.hipR, s.kneeR, s.footR, "legR"]]) {
    out.push(...limb(hipJ, knee, knee, foot, 0.045, "pants", id));
    out.push(ell([foot[0] + p.facing * 0.035, foot[1] - 0.022], 0.07, 0.036, "shoe", "body", 0, { id: `${id}-shoe` }));
  }
  const ax = s.chest[0] - s.hip[0], ay = s.chest[1] - s.hip[1], len = Math.hypot(ax, ay) || 1;
  const nx = -ay / len, ny = ax / len;
  const top = 0.095 * wide, bottom = 0.11 * wide;
  out.push(poly([
    [s.chest[0] - nx * top, s.chest[1] - ny * top], [s.chest[0] + (ax / len) * 0.035, s.chest[1] + (ay / len) * 0.035],
    [s.chest[0] + nx * top, s.chest[1] + ny * top], [s.hip[0] + nx * bottom, s.hip[1] + ny * bottom + 0.012],
    [s.hip[0] - nx * bottom, s.hip[1] - ny * bottom + 0.012],
  ], "shirt", "body", { id: "torso" }));
  const h = s.head, r = B.head;
  out.push(circ(h, r, "skin", "body", { id: "head" }));
  // Hair: a cap over the top of the head with one tuft that trails the motion.
  const f = p.facing, hair = [...arc(h[0], h[1], r * 1.04, r * 1.04, Math.PI * 0.99, Math.PI * 2.01, 12),
    [h[0] + f * r * 0.62, h[1] - r * 0.42], [h[0] + f * r * 0.1, h[1] - r * 0.56], [h[0] - f * r * 0.7, h[1] - r * 0.3]];
  out.push(poly(hair, "hair", "body", { id: "hair" }));
  out.push(poly([[h[0] - r * 0.1, h[1] - r * 0.98], [h[0] + f * r * (0.35 + p.lift), h[1] - r * (1.4 - p.lift * 0.8)],
    [h[0] + r * 0.28, h[1] - r * 0.95]], "hair", "body", { id: "tuft" }));
  out.push(...faceParts(h, p, { closed, talk }));
  out.push(...limb(s.shoulderR, s.elbowR, s.elbowR, s.handR, 0.036, "shirt", "armR"), circ(s.handR, 0.042, "skin", "body", { id: "handR" }));
  return { parts: out, joints: s };
}

// A hand (glove) puppet: no legs, a big head with a hinged mouth, stubby arms.
export function puppetParts(p, { closed = false, open = 0 } = {}) {
  const out = [], x = p.x * 0.55, base = -p.lift * 0.8;   // a booth is narrower than a stage
  const lean = p.lean * 0.5 + p.head * 0.25;
  const chest = [x + Math.sin(lean) * 0.3, base - 0.34 * p.squash];
  const head = [chest[0] + Math.sin(lean + p.head * 0.5) * 0.2, chest[1] - 0.27 * p.squash];
  const arm = (side, [a, e]) => {
    const shoulder = [chest[0] + side * 0.14, chest[1] + 0.06];
    const hand = [shoulder[0] + Math.sin(a + e * 0.4) * 0.2, shoulder[1] + Math.cos(a + e * 0.4) * 0.2];
    return [cap(shoulder, hand, 0.055, "shirt", "body", { id: `arm${side}` }), circ(hand, 0.06, "skin", "body", { id: `hand${side}` })];
  };
  out.push(...arm(-1, p.aL));
  out.push(poly([[x - 0.27, base + 0.42], [chest[0] - 0.16, chest[1]], [chest[0], chest[1] - 0.06], [chest[0] + 0.16, chest[1]], [x + 0.27, base + 0.42]], "shirt", "body", { id: "glove" }));
  out.push(ell(head, 0.23, 0.22 * (0.5 + p.squash / 2), "skin", "body", 0, { id: "head" }));
  out.push(poly([...arc(head[0], head[1], 0.245, 0.235, Math.PI, Math.PI * 2, 12), [head[0] + 0.15, head[1] - 0.08], [head[0], head[1] - 0.13], [head[0] - 0.16, head[1] - 0.06]], "hair", "body", { id: "hair" }));
  const f = faceParts(head, { ...p, mouth: "flat" }, { r: 0.21, closed }).slice(0, -1);   // eyes and brows
  out.push(...f);
  const mouthY = head[1] + 0.09, gape = 0.012 + open * 0.07 + (p.mouth === "open" ? 0.055 : p.mouth === "grin" ? 0.045 : 0);
  const curve = p.mouth === "frown" ? -0.035 : p.mouth === "flat" ? 0 : 0.03;
  out.push(poly([[head[0] - 0.1, mouthY], [head[0] - 0.05, mouthY + curve], [head[0] + 0.05, mouthY + curve], [head[0] + 0.1, mouthY],
    [head[0] + 0.05, mouthY + curve + gape], [head[0] - 0.05, mouthY + curve + gape]], "mouth", "face", { o: false, id: "mouth" }));
  out.push(circ([head[0], head[1] + 0.035], 0.036, "accent", "face", { id: "nose" }));
  out.push(...arm(1, p.aR));
  const joints = { head, chest, headR: 0.23, handL: out[1].p, handR: out[out.length - 1].p, hip: [x, base] };
  return { parts: out, joints };
}

// ---- props -------------------------------------------------------------------------------
export function goalParts(kind, at, scale = 1) {
  const [x, y] = at, s = scale, g = "prop", out = [];
  if (kind === "idea") {
    out.push(circ([x, y - 0.03 * s], 0.1 * s, "goal", g));
    out.push(poly([[x - 0.055 * s, y + 0.035 * s], [x + 0.055 * s, y + 0.035 * s], [x + 0.04 * s, y + 0.1 * s], [x - 0.04 * s, y + 0.1 * s]], "metal", g));
    out.push(line([[x - 0.035 * s, y - 0.01 * s], [x, y - 0.06 * s], [x + 0.035 * s, y - 0.01 * s]], 0.016 * s, "ink", g));
  } else if (kind === "trophy") {
    for (const side of [-1, 1]) out.push(line(arc(x + side * 0.085 * s, y - 0.04 * s, 0.045 * s, 0.05 * s, side > 0 ? -1.5 : Math.PI - 1.7, side > 0 ? 1.7 : Math.PI + 1.5), 0.022 * s, "goal", g));
    out.push(poly([[x - 0.09 * s, y - 0.1 * s], [x + 0.09 * s, y - 0.1 * s], [x + 0.055 * s, y + 0.02 * s], [x - 0.055 * s, y + 0.02 * s]], "goal", g));
    out.push(cap([x, y + 0.02 * s], [x, y + 0.07 * s], 0.02 * s, "goal", g));
    out.push(poly([[x - 0.07 * s, y + 0.07 * s], [x + 0.07 * s, y + 0.07 * s], [x + 0.07 * s, y + 0.11 * s], [x - 0.07 * s, y + 0.11 * s]], "metal", g));
  } else if (kind === "sprout") {
    out.push(poly([[x - 0.075 * s, y + 0.01 * s], [x + 0.075 * s, y + 0.01 * s], [x + 0.05 * s, y + 0.11 * s], [x - 0.05 * s, y + 0.11 * s]], "clayPot", g));
    out.push(cap([x, y + 0.01 * s], [x, y - 0.08 * s], 0.012 * s, "leaf", g));
    out.push(ell([x - 0.05 * s, y - 0.08 * s], 0.058 * s, 0.03 * s, "leaf", g, 0.5));
    out.push(ell([x + 0.05 * s, y - 0.1 * s], 0.058 * s, 0.03 * s, "leaf", g, -0.5));
  } else if (kind === "heart") {
    const pts = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, sx = 16 * Math.sin(a) ** 3;
      const sy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
      pts.push([x + sx * 0.0068 * s, y + sy * 0.0068 * s]);
    }
    out.push(poly(pts, "love", g));
  }
  return out;
}

// The problem, behind and in front of the character. Returns {back, front, darkness}.
export function problemParts(state, t, seed) {
  const back = [], front = [], { problem, trouble, cleared } = state;
  let darkness = 0;
  if (trouble <= 0) return { back, front, darkness };
  const r = rng(seed * 977 + 13), g = "prop";
  if (problem === "rain") {
    const x = HOME - (1 - trouble) * 1.2 + cleared * 1.5, y = -1.3;
    const here = trouble * (1 - span(cleared, 0.7, 1));
    if (here > 0) {
      for (const [dx, dy, rad] of [[-0.17, 0.02, 0.1], [-0.04, -0.05, 0.14], [0.13, -0.01, 0.11], [0.24, 0.04, 0.075]])
        back.push(circ([x + dx, y + dy], rad, "cloud", g, { id: "cloud" }));
      back.push(poly([[x - 0.25, y + 0.02], [x + 0.29, y + 0.04], [x + 0.28, y + 0.11], [x - 0.24, y + 0.11]], "cloud", g, { id: "cloud" }));
      for (let i = 0; i < 16; i++) {
        const px = x - 0.25 + r() * 0.52, phase = (r() + t * (1.7 + r() * 0.4)) % 1, len = 0.05 + r() * 0.03;
        const py = y + 0.13 + phase * 1.02;
        if (py < -0.02 && r() < trouble * (1 - cleared)) front.push(line([[px, py], [px - 0.012, py + len]], 0.012, "water", "fx"));
        else r();
      }
    }
  } else if (problem === "wall") {
    const left = 0.34, w = 0.13, h = 0.17, rows = 5;
    for (let row = 0; row < rows; row++) {
      const drop = trouble < 1 ? (1 - span(trouble, row * 0.12, 0.5 + row * 0.12)) * 1.6 : 0;
      for (let col = 0; col < 2; col++) {
        const jitter = r(), offset = row % 2 ? 0.05 : 0;
        // On the payoff the bricks fly off to the right, top rows first.
        const k = cleared > 0 ? clamp(cleared * 1.6 - (rows - row) * 0.09) : 0;
        const fx = left + col * w + offset + k * (0.5 + jitter * 0.7);
        const fy = -(row + 1) * h - drop - Math.sin(k * Math.PI) * (0.2 + jitter * 0.3) + k * k * (row * h);
        if (k >= 0.98) continue;
        const a = k * (jitter - 0.3) * 4, c = Math.cos(a), s = Math.sin(a), cx = fx + w / 2, cy = fy + h / 2;
        const pts = [[-w / 2 + 0.006, -h / 2 + 0.006], [w / 2 - 0.006, -h / 2 + 0.006], [w / 2 - 0.006, h / 2 - 0.006], [-w / 2 + 0.006, h / 2 - 0.006]]
          .map(([px, py]) => [cx + px * c - py * s, cy + px * s + py * c]);
        back.push(poly(pts, (row + col) % 2 ? "brick" : "brickShade", g, { id: "brick" }));
      }
    }
  } else if (problem === "tangle") {
    const cx = 0.4 + (1 - trouble) * 1.1, cy = -0.27, loose = span(cleared, 0, 1);
    const pts = [];
    for (let i = 0; i <= 90; i++) {
      const a = i * 1.37 + r() * 0.6, rad = 0.09 + r() * 0.16;
      const knot = [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.95];
      const straight = [-0.2 + (i / 90) * 1.5, -0.03 + Math.sin(i * 0.35) * 0.015];   // unravels to one tidy line
      pts.push([lerp(knot[0], straight[0], loose), lerp(knot[1], straight[1], loose)]);
    }
    back.push(line(pts, 0.016, "tangle", g, { id: "tangle" }));
    if (trouble > 0.9 && cleared < 0.3) front.push(line([[HOME + 0.2, -0.46], [cx - 0.12, cy - 0.05]], 0.016, "tangle", g, { id: "tangle" }));
  } else if (problem === "dark") {
    darkness = trouble * (1 - cleared) * 0.86;
  }
  return { back, front, darkness };
}

export function confettiParts(party, seed, top = -1.5) {
  const out = [];
  if (party <= 0) return out;
  const r = rng(seed * 53 + 5), colours = ["accent", "goal", "shirt", "leaf", "love"];
  for (let i = 0; i < 46; i++) {
    const x0 = HOME + (r() - 0.5) * 0.5, vx = (r() - 0.5) * 1.5, vy = -(0.7 + r() * 1.1), spin = r() * 9;
    const x = x0 + vx * Math.min(party, 1.2) * (1 - Math.min(party, 1.2) * 0.3);
    const y = -0.95 + vy * party + 0.9 * party * party;
    if (y > -0.02 || y < top) continue;
    const a = spin * party + i, w = 0.022, h = 0.011 * Math.abs(Math.cos(a * 1.7)) + 0.004;
    const c = Math.cos(a), s = Math.sin(a);
    out.push(poly([[-w, -h], [w, -h], [w, h], [-w, h]].map(([px, py]) => [x + px * c - py * s, y + px * s + py * c]), colours[i % colours.length], "fx", { o: false }));
  }
  return out;
}

// The goal in a thought bubble beside the head.
export function thoughtParts(head, goal, k) {
  if (k <= 0) return [];
  const out = [], cx = head[0] + 0.46, cy = head[1] - 0.25;
  out.push(circ([head[0] + 0.2, head[1] - 0.12], 0.022 * k, "paper", "bubble"));
  out.push(circ([head[0] + 0.27, head[1] - 0.18], 0.036 * k, "paper", "bubble"));
  out.push(ell([cx, cy], 0.2 * k, 0.165 * k, "paper", "bubble"));
  if (k > 0.55) out.push(...goalParts(goal, [cx, cy], 0.95 * (k - 0.55) / 0.45));
  return out;
}

export function sparkParts(head, k) {
  if (k <= 0) return [];
  const out = [];
  for (let i = -2; i <= 2; i++) {
    const a = Math.PI + i * 0.5, r0 = 0.24, r1 = 0.24 + 0.11 * k;
    out.push(line([[head[0] + Math.sin(a) * r0, head[1] + Math.cos(a) * r0], [head[0] + Math.sin(a) * r1, head[1] + Math.cos(a) * r1]], 0.02, "goal", "fx"));
  }
  return out;
}

// Everything on stage at time t, back to front: the one call renderers need.
// `cards` (seconds per beat) holds each beat's performance back behind an intertitle
// of that length and plays the whole performance in the time that remains.
export function scene(tl, t, { problem, goal, seed = 1, cadence = 12, body = humanParts, goalScale = 1.35, cards = null } = {}) {
  const held = hold(t, cadence);
  let segment = tl.at(held);
  if (cards && segment.index !== undefined) {
    const card = cards[segment.index], u = clamp((segment.local - card) / (segment.len - card));
    segment = { ...segment, u, local: u * segment.len };
  }
  const { pose: p, state } = act(segment, { problem, goal });
  const closed = blinking(held, seed);
  const talk = state.talking ? Math.floor(held * 8) % 2 === 0 : null;
  const figure = body(p, { closed, talk, open: talk ? 1 : 0 });
  const trouble = problemParts(state, held, seed);
  const j = figure.joints, parts = [...trouble.back, ...figure.parts];
  if (state.held > 0) {
    // Held clear of the face: above the head, between the raised hands.
    const above = [(j.handL[0] + j.handR[0]) / 2, Math.min(j.handL[1] - 0.1, j.head[1] - (j.headR || BONES.head) - 0.03) - 0.11 * goalScale];
    const from = [j.head[0] + 0.55, j.head[1] - 0.45];
    parts.push(...goalParts(goal, [lerp(from[0], above[0], state.held), lerp(from[1], above[1], state.held)], goalScale));
  }
  parts.push(...thoughtParts(j.head, goal, state.thought), ...sparkParts(j.head, state.spark), ...trouble.front,
    ...confettiParts(state.party, seed));
  return { parts, joints: j, pose: p, state, segment, darkness: trouble.darkness, time: held, cadence };
}

// Colour roles for every shape, from the five palette colours of a story recipe:
// [background, ground, shirt, accent, ink].
export function roles(palette, mix) {
  const [bg, ground, shirt, accent, ink] = palette;
  return {
    bg, ground, shirt, accent, ink,
    shirtShade: mix(shirt, "#000000", 0.28), skin: "#f2b98c", hair: mix(accent, "#2a160d", 0.74),
    pants: mix(shirt, "#101426", 0.68), shoe: mix(accent, "#1a1010", 0.35), mouth: "#5b1f2a",
    goal: "#ffd34d", metal: "#9aa3ad", leaf: "#4fb061", clayPot: "#c8643c", love: "#ef4f6b",
    cloud: "#7d879b", water: "#5aa9e6", brick: "#c05a44", brickShade: "#a14735", tangle: mix(accent, ink, 0.45),
    paper: "#fffdf6",
  };
}
