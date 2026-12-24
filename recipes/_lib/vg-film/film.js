// vg-film: directed films from a shot list (MIT).
//
//   import { film } from "../../_lib/vg-film/film.js";
//   film({ look: "color-block", shots: [{ kind: "statement", seconds: 4, text: "..." }, ...] });
//
// A film is a list of shots on one clock. Each shot is staged by shots.js in the chosen look, has
// its own camera, and hands a single travelling object to the next shot across a transition that is
// centred on the cut, so sound can be cued to shot starts. The film owns timing, colour schemes
// and transitions; shots own composition. Every frame is a function of time alone.
import * as vg from "../vg-scene/vg-scene.js";
import { LOOKS } from "./looks.js";
import { countSeconds, crossSeconds, routeSeconds, stackHold, STAGINGS, strikeSeconds } from "./shots.js";
import { SURFACES } from "./surfaces.js";
import { shapePath, TRANSITIONS } from "./transitions.js";

const LENGTH = { cut: 0, carry: 0.62, iris: 0.8, push: 0.85, slab: 0.85, sheet: 0.6, sweep: 1.0, slip: 0.45 };
const words = (shot) => [shot.text, shot.detail, shot.kicker, shot.left, shot.right, shot.cta, ...(shot.items || []).flatMap((i) => [i.label, i.detail])].filter(Boolean).join(" ");

// A brand colour becomes the accent; it is moved towards the ink only as far as it needs to be seen.
function branded(scheme, colour) {
  if (!colour) return scheme;
  let accent = colour;
  for (let k = 0; k < 10 && vg.contrast(accent, scheme.bg) < 2; k++) accent = vg.mix(colour, scheme.ink, (k + 1) / 10);
  return { ...scheme, accent };
}

export function plan(shots, D) {
  const total = shots.reduce((sum, shot) => sum + shot.seconds, 0);
  let at = 0;
  return shots.map((shot) => { const start = (at / total) * D; at += shot.seconds; return { start, end: (at / total) * D }; });
}

// Moments worth a sound, in film seconds: every cut, and the beats inside shots. The Python side
// (videogenome/film.py) computes the same list, and a test compares the two.
export function cues(shots, D) {
  const out = [];
  plan(shots, D).forEach(({ start, end }, i) => {
    const shot = shots[i], on = end - start, add = (what, at) => out.push({ shot: i, what, at: Math.round((start + at) * 1000) / 1000 });
    if (i) add("cut", 0);
    if (shot.kind === "versus") add("cross", crossSeconds(on));
    if (shot.kind === "number") add("land", countSeconds(on));
    if (shot.kind === "correction") add("strike", strikeSeconds(on));
    if (shot.kind === "journey") shot.items.forEach((_, k) => k && add("stop", (k * (on - routeSeconds(on))) / shot.items.length));
    if (shot.kind === "stack") { const rows = shot.items.length + (shot.text ? 1 : 0), first = shot.text ? 1 : 0; shot.items.forEach((_, k) => (k + first) && add("bar", ((k + first) * (on - stackHold(on))) / rows)); }
  });
  return out;
}

export function film({ look: name, shots, brand_colour: brand = "", grain = null }) {
  const { W, H, D, unit, seed } = vg.setup(), ctx = vg.canvas2d(), look = LOOKS[name];
  if (!look) throw new Error(`unknown look "${name}"`);
  const portrait = H > W * 1.2, landscape = W > H * 1.2;
  const safe = portrait ? { x: W * 0.075, y: H * 0.125, w: W * 0.85, h: H * 0.645 } : landscape ? { x: W * 0.07, y: H * 0.11, w: W * 0.86, h: H * 0.78 } : { x: W * 0.07, y: H * 0.09, w: W * 0.86, h: H * 0.8 };
  const times = plan(shots, D), usual = [...look.cuts];
  const change = shots.map((shot, i) => { if (!i) return { kind: "cut", seconds: 0 }; const kind = shot.transition && shot.transition !== "look" ? shot.transition : usual[(i - 1) % usual.length]; return { kind, seconds: Math.min(LENGTH[kind], 0.4 * Math.min(times[i].end - times[i].start, times[i - 1].end - times[i - 1].start)) }; });
  // A second ground inside a shot (the other side, the fact) is a full surface too, in swapped colours.
  const paint = (g, ground, ink, s, t, cam, i) => {
    const swapped = { bg: ground, ink, accent: vg.mix(ground, "#ffffff", 0.34), second: vg.mix(ground, ink, 0.09), third: vg.mix(ground, s.bg, 0.16) };
    SURFACES[look.surface](g, { W, H, unit, cam, t, s: swapped, i: i + 1, seed, portrait });
  };
  const staged = shots.map((shot, i) => {
    const lead = change[i].seconds / 2, from = times[i].start - lead, to = times[i].end + (change[i + 1]?.seconds || 0) / 2, on = times[i].end - times[i].start, copy = words(shot);
    const read = 0.7 + copy.length / 22;
    if (on < read) throw new Error(`shot ${i + 1} (${shot.kind}) "${copy.slice(0, 40)}" needs ${read.toFixed(1)} s to read but has ${on.toFixed(1)} s; shorten it`);
    const s = branded(look.grounds[(shot.ground ?? i) % look.grounds.length], brand), stage = STAGINGS[shot.kind];
    if (!stage) throw new Error(`unknown shot kind "${shot.kind}"`);
    return { from, to, s, i, ...stage(shot, { W, H, unit, portrait, landscape, safe, look: shot.camera === "still" ? { ...look, energy: 0.12 } : look, s, T: to - from, lead: lead * 2, zero: lead, on, index: i, seed, paint }) };
  });
  const plate = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; }, A = plate(), B = plate(), a = A.getContext("2d"), b = B.getContext("2d");
  const held = (t) => (look.cadence ? Math.floor(t * look.cadence + 1e-6) / look.cadence : t);   // pictures on held drawings, camera smooth

  function draw(g, shot, t, marker) {
    const local = t - shot.from, cam = shot.cam(local);
    SURFACES[look.surface](g, { W, H, unit, cam, t, s: shot.s, i: shot.i, seed, portrait });
    if (look.vignette) vg.vignette(g, look.vignette);   // under the copy, which stays at full strength
    shot.draw(g, held(local), cam);
    const q = shot.relay(held(local), cam);
    if (marker) dot(g, q, q.color || (vg.contrast(shot.s.accent, shot.s.bg) >= 1.7 ? shot.s.accent : shot.s.ink));
    return q;
  }
  function dot(g, q, colour) { if (q.r > 0.4) { shapePath(g, look.shape, q.x, q.y, q.r); g.fillStyle = colour; g.fill(); } }

  vg.loop((t) => {
    let i = staged.length - 1;
    while (i > 0 && t < times[i].start) i--;
    const into = change[i].seconds && t < times[i].start + change[i].seconds / 2 ? i : change[i + 1]?.seconds && t > times[i + 1].start - change[i + 1].seconds / 2 ? i + 1 : 0;
    if (into) {
      const { kind, seconds } = change[into], k = vg.clamp((t - times[into].start) / seconds + 0.5), carried = kind === "carry", one = staged[into - 1], two = staged[into];
      const from = draw(a, one, t, !carried), to = draw(b, two, t, !carried);
      const start = { ...from, r: Math.max(from.r, from.base || 0) }, tones = [one.s.accent, two.s.bg === one.s.bg ? two.s.accent : two.s.bg, one.s.second];
      TRANSITIONS[kind](ctx, A, B, k, { W, H, unit, from: start, to, shape: look.shape, vertical: portrait, seed: seed + into, colours: kind === "slab" ? [one.s.accent, one.s.third, two.s.second] : kind === "iris" ? [one.s.accent, vg.contrast(one.s.accent, one.s.bg) >= 1.7 ? one.s.accent : one.s.ink] : tones });
      if (carried) {   // the relay object crosses in front of both pictures, on an arc of its own
        const e = vg.ease.inOutCubic(k), r = vg.lerp(start.r, Math.max(to.r, to.base || 0), e) * (1 + 0.8 * Math.sin(k * Math.PI)), lift = Math.sin(k * Math.PI) * unit * 0.12;
        dot(ctx, { x: vg.lerp(start.x, to.x, e) + (portrait ? lift : 0), y: vg.lerp(start.y, to.y, e) - (portrait ? 0 : lift), r }, vg.contrast(one.s.accent, two.s.bg) >= 1.7 ? one.s.accent : two.s.accent);
      }
    } else draw(ctx, staged[i], t, true);
    vg.grain(ctx, t, grain ?? look.grain);
  });
  return { times, cues: cues(shots, D) };
}
