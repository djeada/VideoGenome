// vg-film/shots: nine stagings, each a composed picture with its own camera (MIT).
//
// staging(p, env) measures its copy once (and throws if it cannot fit) and returns
//   { cam(t), draw(g, t, cam), relay(t, cam) }
// where t is seconds since the shot became visible, `cam` moves over a world whose resting
// frame is [0, W] x [0, H], and `relay` is where the film's travelling object sits on screen:
// a full stop, the dot of a question mark, a needle, a marker on a path. env carries W, H, unit,
// portrait, landscape, look, s (colours), safe (the copy area), T (seconds visible), zero (the moment
// of the cut), on (seconds between this cut and the next), lead (length of the entrance) and index.
import { clamp, contrast, ease, formatNumber, lerp, mix, readable, rgba, spring, tween } from "../vg-scene/vg-scene.js";
import { layer, path, project, rest } from "./camera.js";
import { drawObject, OBJECTS } from "./objects.js";
import { shapePath } from "./transitions.js";
import { drawLockup, drawNote, entranceSeconds, lockup, note } from "./type.js";

const clean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const inkOn = (bg, s) => readable(bg, [s.ink, s.bg, "#141414", "#FFFFFF"], 4.5);
// An accent that can be read as a mark on this ground, else the ink.
const markOn = (bg, s) => (contrast(s.accent, bg) >= 1.7 ? s.accent : inkOn(bg, s));

function kickerTag(text, env, x, y, { align = "left", color, max = 0.032 } = {}) {
  const words = clean(text);
  if (!words) return null;
  const L = note(words, { x, y, w: env.safe.w, h: env.unit * 0.06 }, env.look.small, { maxLines: 1, maxSize: env.unit * max, minSize: env.unit * 0.02, align, valign: "top", label: "kicker" });
  return { L, draw: (g, k) => drawNote(g, L, color || env.s.ink, k) };
}
function fullStop(L, look, text) {
  const { size, x, y } = L.end, closed = /[?!…]$/.test(text), r = size * (look.head.weight >= 700 ? 0.1 : 0.065);
  return { x: closed ? x - size * 0.13 : x + r * 1.5, y: y - r, r, shown: closed ? 0 : 1 };
}
const strip = (text) => clean(text).replace(/\.$/, "");

// ---- statement: read close, word by word, then pull back to the whole poster --------------------------------------
function statement(p, env) {
  const { W, H, unit, look, s, safe, T, lead } = env, text = strip(p.text);
  const top = p.kicker ? unit * 0.075 : 0;
  const L = lockup(text, { ...safe, y: safe.y + top, w: safe.w - unit * 0.045, h: safe.h - top }, look.head, { maxLines: env.landscape ? 3 : 5, maxSize: unit * 0.36, minSize: unit * 0.062, justify: look.justify, spread: look.spread, label: "statement" });
  const tag = kickerTag(p.kicker, env, L.x, L.y - unit * 0.085);
  const budget = clamp(T * 0.36, 0.8, 2.4), stagger = clamp((budget - look.rise * 0.5) / Math.max(1, L.words - 1), 0.06, 0.36);
  const start = lead ? lead * 0.7 : -0.16, full = start + entranceSeconds(L, { stagger, rise: look.rise * 0.6 }), dot = fullStop(L, look, text);
  const tight = L.words > 1 ? 1 + 0.75 * look.energy : 1 + 0.3 * look.energy, first = L.lines[0];
  const stations = [{ at: 0, x: Math.max(W / tight / 2, first.x + W / tight / 2 - unit * 0.07), y: first.y - first.size * 0.36, z: tight, r: -0.012 * look.energy }];
  L.lines.forEach((line, i) => {
    const last = line.parts.at(-1), k = last.k * stagger + start, x = clamp(last.x + last.w * 0.5, W / tight / 2, W - W / tight / 2);
    stations.push({ at: k + 0.12, x, y: line.y - line.size * 0.36, z: lerp(tight, 1.12, i / L.lines.length), r: 0, ease: ease.inOutSine });
  });
  const back = Math.max(stations.at(-1).at + 0.55, full + 0.1);
  stations.push({ at: back, move: 0.8, x: W / 2, y: H / 2, z: 1 }, { at: Math.max(back + 0.1, T), x: W / 2, y: H / 2, z: 1 + 0.05 * look.energy, ease: ease.linear });
  return {
    cam: (t) => path(stations, t),
    draw(g, t, cam) {
      layer(g, cam, W, H, 1, () => {
        if (tag) tag.draw(g, tween(t, back - 0.5, 0.5));
        drawLockup(g, L, t - start, { entry: look.entry, stagger, rise: look.rise, color: s.ink, accent: readable(s.bg, [s.accent, s.ink], 3), emphasis: clean(p.emphasis) });
      });
    },
    relay(t, cam) { const k = spring(t - full + 0.2, { stiffness: 16, damping: 0.4 }) * dot.shown; return { ...project(cam, W, H, dot.x, dot.y), r: dot.r * cam.z * k, base: dot.r }; },
  };
}

// ---- question: from the dot, back to the mark it belongs to, then the question ---------------------------------------
const HOOK = "M52 70 C52 50 80 48 80 28 C80 12 66 3 50 3 C34 3 21 13 20 30";
function question(p, env) {
  const { W, H, unit, look, s, safe, T, lead } = env, text = clean(p.text);
  const size = env.portrait ? H * 0.3 : env.landscape ? H * 0.8 : H * 0.54;
  const at = env.portrait ? { x: W * 0.5 - size / 2, y: H * 0.135 } : { x: (env.landscape ? W * 0.79 : W * 0.785) - size / 2, y: H / 2 - size / 2 };
  const box = env.portrait ? { ...safe, y: H * 0.475, h: H * 0.295 } : { ...safe, w: env.landscape ? W * 0.55 : W * 0.5 };
  const L = lockup(text, box, look.head, { maxLines: env.portrait ? 4 : 5, maxSize: unit * 0.19, minSize: unit * 0.052, justify: look.justify, spread: 1.5, valign: env.portrait ? "top" : "middle", label: "question" });
  const probe = document.createElementNS("http://www.w3.org/2000/svg", "path"); probe.setAttribute("d", HOOK);
  const long = probe.getTotalLength(), hook = new Path2D(HOOK), k = size / 100, dot = { x: at.x + 52 * k, y: at.y + 90 * k, r: 7.6 * k };
  const pulled = lead * 0.4 + 1.25, asked = pulled - 0.55, stagger = clamp((T * 0.3) / Math.max(1, L.words), 0.05, 0.2);
  const stations = [{ at: 0, x: dot.x, y: dot.y, z: 1 + 3.4 * look.energy, r: 0.05 * look.energy }, { at: lead * 0.4 + 0.15, x: dot.x, y: dot.y - 4 * k, z: 1 + 2.9 * look.energy, r: 0.04 * look.energy }, { at: pulled, x: W / 2, y: H / 2, z: 1 }, { at: Math.max(T, pulled + 0.1), x: W / 2 + (env.portrait ? 0 : W * 0.012), y: H / 2, z: 1 + 0.05 * look.energy, ease: ease.linear }];
  return {
    cam: (t) => path(stations, t),
    draw(g, t, cam) {
      layer(g, cam, W, H, 1, () => {
        g.save(); g.translate(at.x, at.y); g.scale(k, k); g.strokeStyle = markOn(s.bg, s); g.lineWidth = 14.5; g.lineCap = look.shape === "circle" ? "round" : "butt"; g.lineJoin = "round";
        const drawn = tween(t, lead * 0.4 + 0.2, 1.25, ease.inOutCubic);
        if (drawn > 0.002) { g.setLineDash([long * drawn, long * 2]); g.stroke(hook); }
        g.restore();
        drawLockup(g, L, t - asked, { entry: look.entry, stagger, rise: look.rise, color: s.ink, accent: readable(s.bg, [s.accent, s.ink], 3), emphasis: clean(p.emphasis) });
      });
    },
    relay(t, cam) { const beat = 1 + 0.07 * Math.sin(Math.max(0, t - pulled) * 3.2); return { ...project(cam, W, H, dot.x, dot.y), r: dot.r * cam.z * beat, base: dot.r }; },
  };
}

// ---- object: two close details, then the whole thing and its name ------------------------------------------------------
function object(p, env) {
  const { W, H, unit, look, s, safe, T, lead } = env, name = p.object, prop = OBJECTS[name];
  if (!prop) throw new Error(`object shot: unknown object "${name}"`);
  const size = env.portrait ? W * 0.72 : env.landscape ? H * 0.74 : W * 0.46, flip = env.landscape && env.index % 2;
  const at = env.portrait ? { x: W / 2, y: H * 0.335 } : env.landscape ? { x: W * (flip ? 0.26 : 0.74), y: H * 0.5 } : { x: W / 2, y: H * 0.315 };
  const box = env.portrait ? { x: safe.x, y: H * 0.566, w: safe.w, h: H * 0.115 } : env.landscape ? { x: flip ? W * 0.5 : safe.x, y: H * 0.24, w: W * 0.43, h: H * 0.34 } : { x: safe.x, y: H * 0.57, w: safe.w, h: H * 0.17 };
  const align = env.landscape ? "left" : "center";
  const L = lockup(strip(p.text), box, look.head, { maxLines: env.landscape ? 3 : 2, maxSize: unit * 0.17, minSize: unit * 0.05, justify: look.justify, spread: 1.6, align, valign: env.landscape ? "bottom" : "middle", label: "object title" });
  const under = env.landscape ? { x: box.x, y: L.y + L.height + unit * 0.06, w: box.w, h: H * 0.2 } : { x: safe.x + safe.w * 0.05, y: L.y + L.height + unit * 0.05, w: safe.w * 0.9, h: safe.y + safe.h - (L.y + L.height + unit * 0.05) };
  const N = clean(p.detail) && note(p.detail, under, look.body, { maxLines: 3, maxSize: unit * 0.05, minSize: unit * 0.028, align, valign: "top", label: "detail" });
  const tag = kickerTag(p.kicker, env, env.landscape ? box.x : safe.x, env.landscape ? L.y - unit * 0.075 : safe.y, { align });
  const spot = ([x, y]) => ({ x: at.x + (x - 50) / 100 * size, y: at.y + (y - 50) / 100 * size }), close = 1 + 2.1 * look.energy, half = clamp(T * 0.2, 0.55, 1.1);
  const [one, two] = prop.focus.map(spot), out = lead * 0.5 + half * 1.55, pin = spot(prop.pin);
  const stations = [{ at: 0, ...one, z: close, r: -0.05 * look.energy }, { at: lead * 0.5 + half * 0.85, ...two, z: close * 0.86, r: 0.035 * look.energy, ease: ease.inOutSine }, { at: out + 0.35, move: 0.85, x: W / 2, y: H / 2, z: 1 }, { at: Math.max(T, out + 0.5), x: W / 2, y: H / 2, z: 1 + 0.045 * look.energy, ease: ease.linear }];
  const light = contrast("#FFF8EA", s.bg) > 1.25 ? "#FFF8EA" : mix(s.bg, "#ffffff", 0.75), dark = look.object === "glow" ? s.bg : [s.ink, s.bg, "#1A1420"].sort((a, b) => contrast(light, b) - contrast(light, a))[0];
  const a = contrast(s.accent, s.bg) >= 1.35 ? s.accent : s.second, colours = { a, b: a === s.second ? s.third : s.second, c: light, d: dark, e: s.third, ground: s.bg, line: s.ink };
  return {
    cam: (t) => path(stations, t),
    draw(g, t, cam) {
      layer(g, cam, W, H, 1, () => {
        const sway = Math.sin(t * 1.15) * 0.018, lift = Math.sin(t * 1.5) * unit * 0.006;
        g.save(); g.translate(at.x, at.y + size * 0.53); g.scale(1, 0.12); g.beginPath(); g.arc(0, 0, size * (0.36 - lift / unit), 0, 7); g.fillStyle = look.object === "glow" ? rgba(a, 0.12) : "rgba(20,10,30,0.18)"; if (look.object !== "line") g.fill(); g.restore();
        g.save(); g.translate(at.x, at.y + lift); g.rotate(sway); drawObject(g, name, size, look.object, colours); g.restore();
        if (tag) tag.draw(g, tween(t, out - 0.1, 0.5));
        drawLockup(g, L, t - out + 0.25, { entry: look.entry, stagger: Math.min(0.12, look.stagger), rise: look.rise, color: s.ink, accent: readable(s.bg, [s.accent, s.ink], 3), emphasis: clean(p.emphasis) });
        if (N) drawNote(g, N, s.ink, tween(t, out + 0.35, 0.6) * 0.86);
        const ping = ((t - out) * 0.55) % 1; if (t > out) { g.strokeStyle = markOn(s.bg, s); g.globalAlpha = (1 - ping) * 0.7; g.lineWidth = unit * 0.004; shapePath(g, look.shape, pin.x, pin.y, unit * (0.018 + ping * 0.05)); g.stroke(); g.globalAlpha = 1; }
      });
    },
    relay(t, cam) { const k = tween(t, out - 0.3, 0.5, ease.outBack); return { ...project(cam, W, H, pin.x, pin.y), r: unit * 0.017 * cam.z * k, base: unit * 0.017 }; },
  };
}

// ---- number: a share fills a field seen from close up; any other number runs along its own scale --------------------------
// The beats inside a shot depend only on its length, never on the look, so sound can be cued to them.
export const countSeconds = (on) => clamp(on * 0.42, 1, 2.4);
export const routeSeconds = (on) => clamp(on * 0.24, 1.2, 2.2);
export const stackHold = (on) => clamp(on * 0.24, 0.9, 1.8);
export const strikeSeconds = (on) => on * 0.34;
export const crossSeconds = (on) => (on - clamp(on * 0.3, 1.0, 2.0)) / 2;
function niceStep(x) { const p = Math.pow(10, Math.floor(Math.log10(x))), q = x / p; return p * (q < 1.5 ? 1 : q < 3.5 ? 2 : q < 7.5 ? 5 : 10); }
function number(p, env) {
  const { W, H, unit, look, s, safe, T, zero, on } = env, value = Number(p.value), decimals = p.decimals ?? Math.min(3, (String(p.value).split(".")[1] || "").length);
  if (!Number.isFinite(value)) throw new Error("number shot: value is not a number");
  const prefix = clean(p.prefix), suffix = clean(p.suffix);
  // A bare whole number in this range is most likely a year: no separator, and it runs along the decades before it.
  const year = Number.isInteger(value) && value >= 1000 && value <= 2099 && !prefix && !suffix && !decimals, separator = year ? "" : ",", start = year ? value - 60 : 0;
  const show = (v) => formatNumber(v, decimals, { prefix, separator, suffix: suffix.length > 2 ? ` ${suffix}` : suffix });
  const share = suffix === "%" && value > 0 && value <= 100, counted = zero + countSeconds(on), begin = zero;
  const face = { ...(look.figures || look.head), upper: false }, mark = markOn(s.bg, s), figure = readable(s.bg, [s.accent, s.ink], 3), at = (t) => lerp(start, value, tween(t, begin, counted - begin, ease.inOutCubic));
  const numberBox = share ? (env.portrait ? { x: safe.x, y: H * 0.555, w: safe.w, h: H * 0.105 } : env.landscape ? { x: safe.x, y: H * 0.2, w: W * 0.41, h: H * 0.36 } : { x: safe.x, y: H * 0.13, w: W * 0.36, h: H * 0.3 })
    : (env.portrait ? { x: safe.x, y: H * 0.15, w: safe.w, h: H * 0.26 } : { x: safe.x, y: H * (env.landscape ? 0.08 : 0.11), w: safe.w, h: H * 0.38 });
  const align = share && !env.portrait ? "left" : "center";
  const L = lockup(show(value).replace(/ /g, "\u00a0"), numberBox, face, { maxLines: 1, maxSize: unit * 0.62, minSize: unit * 0.08, align, label: "number" });
  const labelBox = share ? (env.portrait ? { x: safe.x, y: H * 0.682, w: safe.w, h: H * 0.062 } : { x: safe.x, y: numberBox.y + numberBox.h + H * 0.03, w: numberBox.w, h: H * 0.27 })
    : (env.portrait ? { x: safe.x, y: H * 0.595, w: safe.w, h: H * 0.15 } : { x: W * 0.12, y: H * 0.77, w: W * 0.76, h: H * 0.14 });
  const N = note(p.text, labelBox, { ...look.body, weight: Math.max(500, look.body.weight) }, { maxLines: 3, maxSize: unit * (share && env.landscape ? 0.062 : 0.066), minSize: unit * 0.032, align, valign: "top", label: "number label" });
  const source = clean(p.detail) && note(p.detail, { x: safe.x, y: Math.max(N.y + N.height + unit * 0.03, share && !env.portrait ? H * 0.86 : 0), w: safe.w, h: unit * 0.05 }, look.body, { maxLines: 1, maxSize: unit * 0.026, minSize: unit * 0.018, align, valign: "top", label: "source" });
  const kick = (t) => (t < counted ? 0 : Math.exp(-(t - counted) * 7) * Math.cos((t - counted) * 24));
  const label = (g, t) => { drawNote(g, N, s.ink, tween(t, counted - 0.35, 0.5)); if (source) drawNote(g, source, s.ink, tween(t, counted + 0.2, 0.5) * 0.65); };
  if (share) {
    const F = env.portrait ? W * 0.72 : env.landscape ? H * 0.78 : W * 0.46, ox = env.portrait ? (W - F) / 2 : env.landscape ? W * 0.93 - F : W * 0.95 - F, oy = env.portrait ? H * 0.128 : env.landscape ? (H - F) / 2 : H * 0.16, step = F / 10, r = step * 0.36;
    const cell = (n) => ({ x: ox + (n % 10 + 0.5) * step, y: oy + F - (Math.floor(n / 10) + 0.5) * step }), first = cell(0);
    const stations = [{ at: 0, x: first.x + step * 0.7, y: first.y - step * 0.5, z: 1 + 5 * look.energy }, { at: begin + 0.1, x: first.x + step * 1.4, y: first.y - step * 0.6, z: 1 + 4.2 * look.energy, ease: ease.linear }, { at: counted + 0.1, x: W / 2, y: H / 2, z: 1 }, { at: Math.max(T, counted + 0.2), x: W / 2, y: H / 2, z: 1 + 0.04 * look.energy, ease: ease.linear }];
    return {
      cam: (t) => path(stations, t),
      draw(g, t, cam) {
        layer(g, cam, W, H, 1, () => {
          const now = at(t);
          for (let n = 0; n < 100; n++) {
            const c = cell(n), on = clamp(now - n), grow = on > 0 ? ease.outBack(clamp(on * 1.4)) : 0;
            shapePath(g, look.shape, c.x, c.y, r * 0.62); g.fillStyle = rgba(s.ink, 0.2); g.fill();
            if (grow > 0) { shapePath(g, look.shape, c.x, c.y, r * grow); g.fillStyle = figure; g.fill(); }
          }
          drawLockup(g, lockup(show(now).replace(/ /g, "\u00a0"), numberBox, face, { maxLines: 1, maxSize: L.lines[0].size * (1 + kick(t) * 0.05), minSize: 1, align, label: "number" }), 9, { entry: "fade", color: s.ink });
          label(g, t);
        });
      },
      relay(t, cam) { const c = cell(clamp(Math.ceil(at(t)) - 1, 0, 99)); return { ...project(cam, W, H, c.x, c.y), r: 0, base: r }; },
    };
  }
  const y = H * (env.portrait ? 0.5 : 0.67), size = Math.abs(value) || 1, step = year ? 1 : niceStep(size / 42), gap = unit * 0.05, tall = unit * 0.075, tickAt = step * 10, places = Math.max(0, -Math.floor(Math.log10(tickAt) + 1e-9));
  const stations = [{ at: 0, x: W / 2, y: lerp(H / 2, y, 0.75), z: 1 + 0.75 * look.energy }, { at: counted + 0.05, x: W / 2, y: H / 2, z: 1, ease: ease.inOutCubic }, { at: Math.max(T, counted + 0.2), x: W / 2, y: H / 2, z: 1 + 0.04 * look.energy, ease: ease.linear }];
  const smallFace = { ...look.small, upper: false, track: 0 };
  return {
    cam: (t) => { const c = path(stations, t); return { ...c, z: c.z * (1 + kick(t) * 0.02) }; },
    draw(g, t, cam) {
      layer(g, cam, W, H, 1, () => {
        const now = at(t), offset = Math.abs(now) / step, sign = value < 0 ? -1 : 1, from = Math.floor(offset - W * 0.75 / gap), to = Math.ceil(offset + W * 0.75 / gap);
        g.fillStyle = s.ink; g.fillRect(-W, y, W * 3, unit * 0.003);
        for (let n = Math.max(0, from); n <= to; n++) {
          const x = W / 2 + (n - offset) * gap, major = n % 10 === 0, past = n <= offset, h = tall * (major ? 1 : n % 5 ? 0.42 : 0.66);
          g.fillStyle = past ? mark : rgba(s.ink, 0.45); g.fillRect(x - unit * 0.0022, y - h, unit * (major ? 0.0056 : 0.0038), h);
          if (major) { g.font = `${smallFace.weight} ${unit * 0.026}px ${smallFace.family}`; g.textAlign = "center"; g.textBaseline = "top"; g.fillStyle = rgba(s.ink, past ? 0.9 : 0.5); g.fillText(formatNumber(sign * n * step, places, { separator }), x, y + unit * 0.016); g.textAlign = "left"; }
        }
        drawLockup(g, lockup(show(now).replace(/ /g, "\u00a0"), numberBox, face, { maxLines: 1, maxSize: L.lines[0].size * (1 + kick(t) * 0.045), minSize: 1, align, label: "number" }), 9, { entry: "fade", color: figure });
        label(g, t);
      });
    },
    relay(t, cam) { return { ...project(cam, W, H, W / 2, y - tall * 1.32), r: unit * 0.02 * cam.z, base: unit * 0.02 }; },
  };
}

// ---- versus: the camera visits one side, crosses to the other, then shows both --------------------------------------------------
function versus(p, env) {
  const { W, H, unit, look, s, T, lead, safe, zero, on } = env, tall = !env.landscape && env.portrait;
  const edge = tall ? H * 0.8 : W * 0.72, other = markOn(s.bg, s), otherInk = readable(other, [s.bg, s.ink, "#141414", "#FFFFFF"], 4.5);
  const boxes = tall ? [{ x: safe.x, y: H * 0.375, w: safe.w, h: H * 0.335 }, { x: safe.x, y: H * 0.915, w: safe.w, h: H * 0.335 }] : [{ x: W * 0.06, y: H * 0.24, w: W * 0.58, h: H * 0.56 }, { x: W * 0.8, y: H * 0.24, w: W * 0.58, h: H * 0.56 }];
  const sides = [[p.left_tag, p.left, s.ink], [p.right_tag, p.right, otherInk]].map(([tag, text, ink], i) => {
    const pill = clean(tag) && note(tag, { x: boxes[i].x, y: boxes[i].y, w: boxes[i].w - unit * 0.1, h: unit * 0.05 }, look.small, { maxLines: 1, maxSize: unit * 0.036, minSize: unit * 0.02, valign: "top", label: "side label" });
    const L = lockup(strip(text), { ...boxes[i], y: boxes[i].y + unit * 0.09, h: boxes[i].h - unit * 0.09 }, look.head, { maxLines: 4, maxSize: unit * 0.2, minSize: unit * 0.05, justify: look.justify, spread: 1.7, valign: "top", label: "side" });
    if (!tall) {   // hung from the middle of the frame, so both sides sit on one axis
      const drop = Math.max(0, (H - (L.y + L.height - boxes[i].y)) / 2 - boxes[i].y);
      for (const block of [pill, L]) if (block) { block.y += drop; block.lines.forEach((line) => { line.y += drop; }); }
    }
    return { pill, L, ink };
  });
  const seat = tall ? 0.45 : 0.5, over = zero + crossSeconds(on), open = zero + crossSeconds(on) * 2;
  const look1 = tall ? { x: W / 2, y: boxes[0].y + boxes[0].h / 2 + H * (0.5 - seat), z: 1 } : { x: edge / 2 - W * 0.01, y: H / 2, z: 1.3 };
  const look2 = tall ? { x: W / 2, y: boxes[1].y + boxes[1].h / 2 + H * (0.5 - seat), z: 1 } : { x: edge * 1.5 + W * 0.01, y: H / 2, z: 1.3 };
  const span = tall ? { x: W / 2, y: edge + H * 0.05 / 0.7, z: 0.72 } : { x: edge, y: H / 2, z: 0.69 };
  const stations = [{ at: 0, ...look1, z: look1.z * (1 + 0.12 * look.energy) }, { at: over - 0.2, ...look1, ease: ease.outCubic }, { at: over + 0.55, move: 0.8, ...look2, ease: ease.inOutExpo }, { at: open - 0.05, ...look2, z: look2.z * 1.03, ease: ease.linear }, { at: open + 0.75, move: 0.85, ...span }, { at: T + 0.8, ...span, z: span.z * 1.03, ease: ease.linear }];
  return {
    cam: (t) => path(stations, t),
    draw(g, t, cam) {
      const seam = project(cam, W, H, tall ? W / 2 : edge, tall ? edge : H / 2);
      g.save(); g.beginPath(); if (tall) g.rect(0, seam.y, W, Math.max(0, H - seam.y)); else g.rect(seam.x, 0, Math.max(0, W - seam.x), H); g.clip(); env.paint(g, other, otherInk, s, t, cam, env.index); g.restore();
      layer(g, cam, W, H, 1, () => {
        sides.forEach(({ pill, L, ink }, i) => {
          const from = i ? over + 0.25 : lead * 0.45, local = t - from;
          if (local <= 0) return;
          g.save(); g.globalAlpha = i ? 1 : lerp(1, 0.55, tween(t, over, 0.5) * (1 - 0.6 * tween(t, open, 0.6)));
          if (pill) { const q = tween(local, 0, 0.4, ease.outBack), pad = unit * 0.018; g.save(); g.translate(pill.x, pill.y); g.scale(q, q); g.translate(-pill.x, -pill.y); g.fillStyle = ink; g.beginPath(); g.roundRect(pill.x, pill.y - pad * 0.9, pill.w + pad * 2.4, pill.height + pad * 1.9, look.shape === "circle" ? unit : 0); g.fill(); g.translate(pad * 1.2, 0); drawNote(g, pill, i ? other : s.bg); g.restore(); }
          drawLockup(g, L, local - 0.12, { entry: look.entry, stagger: Math.min(0.14, look.stagger), rise: look.rise, color: ink });
          g.restore();
        });
        g.fillStyle = s.ink; const w = unit * 0.006; if (tall) g.fillRect(-W * 2, edge - w / 2, W * 5, w); else g.fillRect(edge - w / 2, -H * 2, w, H * 5);
      });
    },
    relay(t, cam) { const k = tween(t, lead * 0.4, 0.5, ease.outBack), slide = tween(t, over - 0.2, 0.9, ease.inOutCubic), q = tall ? project(cam, W, H, W * lerp(0.86, 0.5, slide), edge) : project(cam, W, H, edge, H * lerp(0.8, 0.5, slide)); return { ...q, r: unit * 0.032 * k, base: unit * 0.032 }; },
  };
}

// ---- journey: one world with stops; the camera follows the marker, then shows the whole route -------------------------------------
function journey(p, env) {
  const { W, H, unit, look, s, T, lead, safe, zero, on } = env, stops = p.items.map((x) => ({ label: strip(x.label), note: clean(x.detail) })), n = stops.length, tall = env.portrait;
  if (n < 2) throw new Error("journey shot: give at least two stops");
  const sx = W * 0.62, sy = tall ? H * 0.37 : H * 0.62;
  const boxOf = (c) => (tall ? { x: W * 0.25, y: c.y - H * 0.115, w: W * 0.65, h: H * 0.15 } : { x: c.x - W * 0.3, y: c.y - H * 0.33, w: W * 0.56, h: H * 0.38 });
  const places = stops.map((stop, i) => {
    const c = tall ? { x: W / 2, y: H * 0.45 + i * sy } : { x: W / 2 + i * sx, y: H / 2 + (i % 2 ? sy : 0) };
    const node = tall ? { x: W * 0.16, y: c.y - H * 0.03 } : { x: c.x - W * 0.28, y: c.y + H * 0.29 };
    const box = boxOf(c);
    const L = lockup(stop.label, box, look.head, { maxLines: 2, maxSize: unit * (tall ? 0.13 : 0.22), minSize: unit * 0.05, justify: false, valign: "bottom", label: "stop" });
    const detail = (drop) => stop.note && note(stop.note, tall ? { x: box.x, y: box.y + box.h + Math.max(H * 0.018, drop), w: box.w, h: H * 0.085 } : { x: box.x, y: box.y + box.h + Math.max(H * 0.035, drop), w: W * 0.48, h: H * 0.13 }, look.body, { maxLines: 2, maxSize: unit * 0.052, minSize: unit * 0.029, valign: "top", label: "stop detail" });
    return { c, node, L, detail };
  });
  // One size for every stop's label, so the route reads as a set.
  const even = Math.min(...places.map((q) => q.L.lines[0].size));
  places.forEach((q, i) => { q.L = lockup(stops[i].label, boxOf(q.c), look.head, { maxLines: 2, maxSize: even, minSize: even * 0.98, justify: false, valign: "bottom", label: "stop" }); q.N = q.detail(even * 0.24 + unit * 0.016); });   // below the tails of g and y
  const each = (on - routeSeconds(on)) / n, arrive = (i) => zero + i * each;
  const span = tall ? (() => { const top = places[0].c.y - H * 0.12, bottom = places.at(-1).c.y + H * 0.13, z = Math.min(1, H * 0.645 / (bottom - top)); return { x: W * 0.5, y: (top + bottom) / 2 + H * 0.05 / z, z }; })()
    : (() => { const w = (n - 1) * sx + W * 0.7, h = places[1].c.y - places[0].c.y + H * 0.68, z = Math.min(1, W * 0.92 / w, H * 0.86 / h); return { x: places[0].c.x + (n - 1) * sx / 2 + W * 0.01, y: places[0].c.y + (places[1].c.y - places[0].c.y) / 2 + H * 0.02, z }; })();
  const near = tall ? 1 + 0.16 * Math.min(1, look.energy) : 1 + 0.1 * look.energy, midX = tall ? W * 0.045 : 0, stations = [{ at: 0, x: places[0].c.x + midX, y: places[0].c.y + (tall ? H * 0.05 : 0), z: near * (1 + 0.3 * look.energy) }];
  places.forEach((q, i) => { const goal = { x: q.c.x + midX, y: q.c.y + (tall ? H * 0.05 : 0), z: near }; stations.push({ at: arrive(i) + (i ? 0.42 : 0.7), move: i ? 0.85 : undefined, ...goal, ease: i ? ease.inOutCubic : ease.outCubic }); if (each > 1.4) stations.push({ at: arrive(i + 1) - 0.45, ...goal, z: near * 1.03, ease: ease.linear }); });
  stations.push({ at: arrive(n) + 0.7, move: 0.95, ...span, ease: ease.inOutCubic }, { at: T + 0.8, ...span, z: span.z * 1.02, ease: ease.linear });
  // The route: a soft S between nodes, sampled once so the marker can ride it.
  const route = [];
  places.forEach((q, i) => { if (!i) return; const a = places[i - 1].node, b = q.node; for (let k = i > 1 ? 1 : 0; k <= 40; k++) { const f = k / 40, m = ease.inOutCubic(clamp((f - 0.76) / 0.24)); route.push(tall ? { x: lerp(a.x, b.x, f) + Math.sin(f * Math.PI * 2) * W * 0.03, y: lerp(a.y, b.y, f) } : { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, m) + Math.sin(clamp(f / 0.76) * Math.PI) * H * 0.018 }); } });
  const along = (f) => { const q = clamp(f) * (route.length - 1), k = Math.min(route.length - 2, Math.floor(q)); return { x: lerp(route[k].x, route[k + 1].x, q - k), y: lerp(route[k].y, route[k + 1].y, q - k) }; };
  const travelled = (t) => { let f = 0; for (let i = 1; i < n; i++) f += tween(t, arrive(i) - 0.45, 0.9, ease.inOutCubic) / (n - 1); return f; };
  const mark = markOn(s.bg, s);
  return {
    cam: (t) => path(stations, t),
    draw(g, t, cam) {
      const f = travelled(t), open = tween(t, arrive(n), 0.7);
      layer(g, cam, W, H, 1, () => {
        const wide = unit * 0.011 / Math.pow(cam.z, 0.5);
        g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = wide; g.strokeStyle = rgba(s.ink, 0.24); g.setLineDash([wide * 0.1, wide * 2.4]); g.beginPath(); route.forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.stroke(); g.setLineDash([]);
        const upto = f * (route.length - 1); g.strokeStyle = mark; g.lineWidth = wide * 1.25; g.beginPath(); g.moveTo(route[0].x, route[0].y); for (let k = 1; k <= upto; k++) g.lineTo(route[k].x, route[k].y); const head = along(f); g.lineTo(head.x, head.y); g.stroke();
        places.forEach((q, i) => {
          const local = t - arrive(i) + (i ? 0.05 : -0.05), here = clamp(local / 0.4), left = i < n - 1 ? tween(t, arrive(i + 1) - 0.3, 0.6) : 0;
          g.font = `900 ${tall ? W * 0.52 : H * 0.62}px ${(look.figures || look.head).family}`; g.textBaseline = "alphabetic"; g.textAlign = "right"; g.fillStyle = rgba(s.ink, 0.07 + 0.09 * here * (1 - left * (1 - open)));
          g.fillText(String(i + 1), tall ? W * 0.98 : q.c.x + W * 0.36, q.c.y + (tall ? W * 0.17 : H * 0.1)); g.textAlign = "left";
          if (local <= 0) return;
          g.save(); g.globalAlpha = lerp(1, 0.3, left * (1 - open));
          drawLockup(g, q.L, local - 0.12, { entry: look.entry, stagger: Math.min(0.12, look.stagger), rise: look.rise, color: s.ink });
          if (q.N) drawNote(g, q.N, s.ink, tween(local, 0.45, 0.5) * 0.85 * (1 - open * (tall ? 0 : n > 3 ? 1 : 0)));
          shapePath(g, look.shape, q.node.x, q.node.y, unit * 0.026 * tween(local, 0, 0.45, ease.outBack)); g.fillStyle = s.bg; g.fill(); g.lineWidth = unit * 0.007; g.strokeStyle = mark; g.stroke();
          g.restore();
        });
      });
    },
    relay(t, cam) { const q = along(travelled(t)), k = tween(t, lead * 0.35, 0.45, ease.outBack); return { ...project(cam, W, H, q.x, q.y), r: unit * 0.017 * k * Math.pow(cam.z, 0.4), base: unit * 0.017 }; },
  };
}

// ---- stack: full-width bars land one by one until they are the picture ---------------------------------------------------------------
function stack(p, env) {
  const { W, H, unit, look, s, T, zero, on, safe } = env, title = strip(p.text), items = p.items.map((x) => strip(x.label)), rows = items.length + (title ? 1 : 0);
  if (items.length < 2) throw new Error("stack shot: give at least two items");
  const rowH = safe.h / rows, pad = rowH * 0.16, x = safe.x + unit * 0.085, w = safe.x + safe.w - x;
  const fitRow = (text, size, least) => lockup(text, { x, y: 0, w, h: rowH - pad * 2 }, look.head, { maxLines: 2, maxSize: size, minSize: least, justify: false, label: "item" });
  const even = Math.min(...items.map((text) => fitRow(text, unit * 0.15, unit * 0.045).lines[0].size)), blocks = items.map((text) => fitRow(text, even, even * 0.98));
  const head = title && lockup(title, { x: safe.x, y: 0, w: safe.w, h: rowH - pad * 1.4 }, look.head, { maxLines: 2, maxSize: Math.min(unit * 0.15, even * 1.3), minSize: unit * 0.045, justify: false, label: "title" });
  const tones = [s.accent, s.second, s.ink, s.third].filter((c, i, all) => all.indexOf(c) === i && contrast(c, s.bg) > 1.12);
  if (tones.length < 3) tones.push(mix(s.ink, s.bg, 0.24));   // two-colour looks still need bars that part
  if (tones.length < 3) tones.splice(1, 0, mix(s.ink, s.bg, 0.86));
  const colour = (i) => tones[i % tones.length];
  const top = (row) => (row === 0 ? -H : safe.y + row * rowH), bottom = (row) => (row === rows - 1 ? H * 2 : safe.y + (row + 1) * rowH), first = title ? 1 : 0;
  const each = (on - stackHold(on)) / rows, land = (row) => zero + row * each, z0 = 1 + 0.55 * look.energy;
  const mid = (row) => safe.y + (row + 0.5) * rowH, focus = (row, z) => ({ x: W / 2 - (z - 1) * W * 0.24, y: clamp(mid(row), H / z / 2, H - H / z / 2), z });
  const stations = [{ at: 0, ...focus(0, z0) }];
  for (let row = 0; row < rows; row++) stations.push({ at: land(row) + 0.45, move: row ? 0.6 : 0.4, ...focus(row, lerp(z0, 1.08, row / (rows - 1))) });
  stations.push({ at: land(rows) + 0.35, move: 0.7, ...rest(W, H) }, { at: T + 0.6, ...rest(W, H), z: 1 + 0.03 * look.energy, ease: ease.linear });
  const bullet = (row) => ({ x: safe.x + unit * 0.024, y: mid(row) });
  return {
    cam: (t) => path(stations, t),
    draw(g, t, cam) {
      layer(g, cam, W, H, 1, () => {
        if (head) { g.save(); g.translate(0, safe.y + (rowH - head.height) / 2 - head.y); drawLockup(g, head, t - land(0), { entry: look.entry, stagger: Math.min(0.12, look.stagger), rise: look.rise, color: s.ink }); g.restore(); }
        items.forEach((_, i) => {
          const row = i + first, local = t - land(row); if (local <= 0) return;
          const k = ease.outExpo(clamp(local / 0.55)), side = i % 2 ? 1 : -1, c = colour(i), L = blocks[i];
          g.save(); g.translate((1 - k) * W * 1.5 * side, 0); g.fillStyle = c; g.fillRect(-W, top(row), W * 3, bottom(row) - top(row) + 1); g.restore();
          g.save(); g.translate(0, mid(row) - L.height / 2 - L.y); drawLockup(g, L, local - 0.22, { entry: look.entry === "type" ? "rise" : look.entry, stagger: 0.06, rise: look.rise * 0.8, color: inkOn(c, s) }); g.restore();
          const b = bullet(row); shapePath(g, look.shape, b.x, b.y, unit * 0.017 * tween(local, 0.3, 0.4, ease.outBack)); g.fillStyle = inkOn(c, s); g.fill();
        });
      });
    },
    relay(t, cam) { let row = first; for (let k = first + 1; k < rows; k++) if (t >= land(k) + 0.3) row = k; const b = bullet(row); return { ...project(cam, W, H, b.x, b.y), r: 0, base: unit * 0.017 }; },
  };
}

// ---- correction: the claim is struck out and the fact takes over the frame -------------------------------------------------------------
function correction(p, env) {
  const { W, H, unit, look, s, T, lead, safe, zero, on } = env, ground = markOn(s.bg, s), ink = readable(ground, [s.bg, s.ink, "#141414", "#FFFFFF"], 4.5), head = unit * 0.1;
  // The area leaves room for the full stop that ends the fact.
  const area = { ...safe, y: safe.y + head, w: safe.w - unit * 0.045, h: safe.h - head }, options = { maxLines: env.landscape ? 3 : 5, maxSize: unit * 0.26, minSize: unit * 0.056, justify: look.justify, spread: 1.8 };
  const A = lockup(strip(p.left), area, look.head, { ...options, label: "claim" }), B = lockup(strip(p.right), area, look.head, { ...options, label: "fact" });
  const tagA = kickerTag(p.left_tag, env, A.x, A.y - unit * 0.085, { max: 0.04 }), tagB = kickerTag(p.right_tag, env, B.x, B.y - unit * 0.085, { max: 0.04, color: ink });
  const strike = zero + strikeSeconds(on), crossed = strike + 0.5, turn = crossed + 0.12, last = A.lines.at(-1), far = Math.hypot(W, H) * 1.5, dot = fullStop(B, look, strip(p.right)), stagger = clamp((T * 0.2) / B.words, 0.05, 0.16), done = turn + 0.35 + entranceSeconds(B, { stagger, rise: look.rise * 0.6 });
  const pen = (t) => { const q = clamp((t - strike) / 0.5) * A.lines.length, i = Math.min(A.lines.length - 1, Math.floor(q)), line = A.lines[i], f = ease.inOutSine(clamp(q - i)); return { i, f, x: lerp(line.x - unit * 0.02, line.x + line.w + unit * 0.02, f), y: line.y - line.size * 0.34 }; };
  const stations = [{ at: 0, x: W / 2, y: H / 2, z: 1 + 0.16 * look.energy }, { at: strike, x: W / 2, y: H / 2, z: 1, ease: ease.outCubic }, { at: crossed, x: last.x + last.w * 0.6, y: last.y - last.size * 0.3, z: 1 + 0.22 * look.energy }, { at: turn + 0.4, ...rest(W, H), z: 1 + 0.12 * look.energy }, { at: T, ...rest(W, H), ease: ease.outCubic }];
  return {
    cam: (t) => { const c = path(stations, t), jolt = t > strike && t < turn ? Math.sin(t * 90) * unit * 0.003 * look.energy : 0; return { ...c, x: c.x + jolt, y: c.y - jolt }; },
    draw(g, t, cam) {
      layer(g, cam, W, H, 1, () => {
        if (t < turn + 0.6) {
          if (tagA) tagA.draw(g, tween(t, lead * 0.5, 0.4));
          drawLockup(g, A, t - lead * 0.5, { entry: look.entry, stagger: clamp((strike - lead) * 0.6 / A.words, 0.05, 0.2), rise: look.rise, color: s.ink, alpha: lerp(1, 0.5, tween(t, strike, 0.5)) });
          if (t > strike) { const q = pen(t); g.fillStyle = ground; A.lines.forEach((line, i) => { if (i <= q.i) g.fillRect(line.x - unit * 0.02, line.y - line.size * 0.4, (line.w + unit * 0.04) * (i < q.i ? 1 : q.f), line.size * 0.12); }); }
        }
      });
      if (t <= turn) return;
      const q = pen(strike + 1), from = project(cam, W, H, q.x, q.y);
      g.save(); shapePath(g, look.shape, from.x, from.y, lerp(unit * 0.02, far, tween(t, turn, 0.6, ease.inOutCubic))); g.clip(); env.paint(g, ground, ink, s, t, cam, env.index);
      layer(g, cam, W, H, 1, () => {
        if (tagB) tagB.draw(g, tween(t, turn + 0.35, 0.4));
        drawLockup(g, B, t - turn - 0.35, { entry: look.entry, stagger, rise: look.rise, color: ink });
      });
      g.restore();
    },
    relay(t, cam) {
      if (t < turn + 0.3) { const q = pen(t), k = tween(t, strike - 0.25, 0.25); return { ...project(cam, W, H, q.x, q.y), r: unit * 0.02 * k, base: unit * 0.02 }; }
      return { ...project(cam, W, H, dot.x, dot.y), r: dot.r * dot.shown * spring(t - done + 0.2, { stiffness: 16, damping: 0.4 }), base: dot.r, color: ink };
    },
  };
}

// ---- signoff: the travelling object lands as the full stop of the name --------------------------------------------------------------------
function signoff(p, env) {
  const { W, H, unit, look, s, T, lead, safe } = env, name = strip(p.text), line = clean(p.detail), cta = clean(p.cta), foot = clean(p.source);
  const share = env.portrait ? 0.3 : 0.42, L = lockup(name, { x: safe.x + safe.w * 0.02, y: safe.y + safe.h * (env.portrait ? 0.13 : 0.06), w: safe.w * 0.92, h: safe.h * share }, look.head, { maxLines: 2, maxSize: unit * 0.3, minSize: unit * 0.07, justify: false, align: "center", valign: "bottom", label: "name" });
  let y = L.y + L.height + unit * 0.065;
  const N = line && note(line, { x: safe.x + safe.w * 0.06, y, w: safe.w * 0.88, h: safe.h * 0.2 }, look.body, { maxLines: 2, maxSize: unit * 0.058, minSize: unit * 0.032, align: "center", valign: "top", label: "closing line" });
  if (N) y += N.height + unit * 0.065;
  const C = cta && note(cta, { x: safe.x, y: 0, w: safe.w * 0.8, h: unit * 0.07 }, { ...look.small, upper: false, track: 0 }, { maxLines: 1, maxSize: unit * 0.056, minSize: unit * 0.03, valign: "top", label: "call to action" });
  const F = foot && note(foot, { x: safe.x, y: safe.y + safe.h - unit * 0.06, w: safe.w, h: unit * 0.06 }, look.body, { maxLines: 2, maxSize: unit * 0.026, minSize: unit * 0.018, align: "center", valign: "bottom", label: "source" });
  const fill = markOn(s.bg, s), text = readable(fill, [s.bg, s.ink, "#141414", "#FFFFFF"], 4.5), dot = fullStop(L, look, name), named = lead * 0.5 + entranceSeconds(L, { stagger: look.stagger, rise: look.rise * 0.6 }), z0 = 1 + 0.22 * look.energy;
  const stations = [{ at: 0, x: W / 2, y: L.y + L.height / 2, z: z0 }, { at: Math.max(0.9, named + 0.4), ...rest(W, H) }, { at: T + 0.1, ...rest(W, H), z: 1 + 0.035 * look.energy, ease: ease.linear }];
  return {
    cam: (t) => path(stations, t),
    draw(g, t, cam) {
      layer(g, cam, W, H, 1, () => {
        drawLockup(g, L, t - lead * 0.5, { entry: look.entry, stagger: look.stagger, rise: look.rise, color: s.ink });
        if (N) { g.save(); g.translate(0, (1 - tween(t, named, 0.6)) * unit * 0.03); drawNote(g, N, s.ink, tween(t, named, 0.6) * 0.9); g.restore(); }
        if (C) {
          const k = spring(t - named - 0.35, { stiffness: 12, damping: 0.5 }), padX = unit * 0.05, padY = unit * 0.03, bw = C.w + padX * 2, bh = C.height + padY * 2, beat = 1 + 0.025 * Math.max(0, Math.sin((t - named) * 3.4));
          if (k > 0) { g.save(); g.translate(W / 2, y + bh / 2); g.scale(k * beat, k * beat); g.fillStyle = fill; g.beginPath(); g.roundRect(-bw / 2, -bh / 2, bw, bh, look.shape === "circle" ? bh / 2 : 0); g.fill(); g.translate(-C.w / 2 - C.x, -C.height / 2 - C.y); drawNote(g, C, text); g.restore(); }
        }
        if (F) drawNote(g, F, s.ink, tween(t, named + 0.5, 0.6) * 0.7);
      });
    },
    relay(t, cam) { const drop = clamp((t - named + 0.45) / 0.5), fall = drop < 1 ? ease.inCubic(drop) : 1, hop = drop >= 1 ? Math.abs(Math.sin((t - named - 0.05) * 9)) * Math.exp(-(t - named - 0.05) * 6) : 0, q = project(cam, W, H, dot.x, dot.y - (1 - fall) * unit * 0.5 - hop * unit * 0.06); return { ...q, r: dot.shown * dot.r * cam.z * clamp(drop * 4), base: dot.r }; },
  };
}

export const STAGINGS = { statement, question, object, number, versus, journey, stack, correction, signoff };
