// vg-film/surfaces: ten living backgrounds that answer the camera (MIT).
//
// surface(g, { W, H, unit, cam, t, s, i, seed, portrait }): `s` is the shot's colour scheme, `t` film
// time, `i` the shot number. Far planes use a small depth, so a camera move reads as space. Each
// covers the frame at any camera position, moves slowly and stays quieter than the copy.
import { clamp, mix, rgba, rng } from "../vg-scene/vg-scene.js";
import { layer } from "./camera.js";

const TAU = Math.PI * 2;
const canvasOf = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const cache = new Map();
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
const wrap = (x, span) => ((x % span) + span) % span;

function fibres(seed, colour) {
  return once(`fibres-${seed}-${colour}`, () => {
    const c = canvasOf(420, 420), g = c.getContext("2d"), r = rng(seed + 71);
    for (let k = 0; k < 9000; k++) { g.fillStyle = rgba(colour, r() * 0.1); g.fillRect(r() * 420, r() * 420, 1 + r(), 1 + r()); }
    for (let k = 0; k < 240; k++) { const x = r() * 420, y = r() * 420, a = r() * TAU; g.strokeStyle = rgba(colour, 0.05 + r() * 0.08); g.lineWidth = 0.7; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9, x + Math.cos(a + 0.7) * 18, y + Math.sin(a + 0.7) * 18); g.stroke(); }
    return c;
  });
}

export const SURFACES = {
  // A dark valley at last light: a warm band behind three ridges, haze and dust in the air.
  horizon(g, { W, H, unit, cam, t, s, i, seed }) {
    const base = H * 0.7, sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, s.bg); sky.addColorStop(0.42, mix(s.bg, s.second, 0.55)); sky.addColorStop(0.66, mix(s.second, s.third, 0.5)); sky.addColorStop(0.74, mix(s.third, s.accent, 0.35)); sky.addColorStop(1, s.bg);
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    layer(g, cam, W, H, 0.06, () => {
      const x = W * (0.3 + 0.4 * ((i * 0.618) % 1)), glow = g.createRadialGradient(x, base, 0, x, base, unit * 0.75);
      glow.addColorStop(0, rgba(s.accent, 0.55)); glow.addColorStop(0.25, rgba(s.accent, 0.2)); glow.addColorStop(1, rgba(s.accent, 0));
      g.fillStyle = glow; g.fillRect(-W, -H, W * 3, H * 3);
    });
    [[0.1, 0.0, 0.62, 0.17], [0.18, 0.055, 0.8, 0.13], [0.3, 0.14, 0.95, 0.1]].forEach(([depth, drop, dark, height], k) => layer(g, cam, W, H, depth, () => {
      const phase = seed * 1.7 + i * 2.3 + k * 11;
      g.beginPath(); g.moveTo(-W, H * 3);
      for (let x = -W; x <= W * 2; x += unit * 0.02) {
        const q = x / unit * (2.2 + k * 0.9), n = Math.sin(q + phase) * 0.5 + Math.sin(q * 2.3 + phase * 1.3) * 0.27 + Math.sin(q * 5.1 + phase * 0.7) * 0.12 + Math.sin(q * 11.3 + phase) * 0.04;
        g.lineTo(x, base + drop * H - (n * 0.5 + 0.5) * height * unit);
      }
      g.lineTo(W * 2, H * 3); g.closePath(); g.fillStyle = mix(mix(s.third, s.second, 0.6), s.bg, dark); g.fill();
      const haze = g.createLinearGradient(0, base + drop * H - unit * 0.02, 0, base + drop * H + unit * 0.2);
      haze.addColorStop(0, rgba(s.accent, 0)); haze.addColorStop(0.5, rgba(mix(s.accent, s.second, 0.5), 0.1 - k * 0.03)); haze.addColorStop(1, rgba(s.bg, 0));
      g.fillStyle = haze; g.fillRect(-W, base - unit * 0.1, W * 3, unit * 0.6);
    }));
    const r = rng(seed * 7 + 5);
    for (let k = 0; k < 70; k++) {
      const depth = 0.3 + r() * 1.1, x = wrap(r() * W * 1.2 + t * unit * 0.012 * depth - (cam.x - W / 2) * depth * 0.5, W * 1.2) - W * 0.1, y = wrap(r() * H - t * unit * 0.02 * (0.4 + r()), H);
      g.fillStyle = rgba(s.accent, (0.12 + 0.3 * r()) * (0.6 + 0.4 * Math.sin(t * 1.3 + k))); g.beginPath(); g.arc(x, y, unit * 0.0012 * (0.6 + depth * 1.6), 0, TAU); g.fill();
    }
  },
  // Large cut geometry from the poster tradition: a quarter disc, bars and a ring, held at the edges.
  blocks(g, { W, H, unit, cam, t, s, i, portrait }) {
    g.fillStyle = s.bg; g.fillRect(0, 0, W, H);
    const turn = t * 0.05 + i * 0.8, left = i % 2 === 0;
    layer(g, cam, W, H, 0.12, () => {
      g.fillStyle = s.second; g.save(); g.translate(left ? 0 : W, H); g.rotate(turn); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, unit * (portrait ? 0.56 : 0.36), -Math.PI * 0.8, Math.PI * 0.8); g.closePath(); g.fill(); g.restore();
    });
    layer(g, cam, W, H, 0.2, () => {
      const len = portrait ? H * 0.085 : H * 0.07, step = unit * 0.075, x0 = left ? W - step * 5.2 : step * 0.6;
      g.fillStyle = s.third; for (let k = 0; k < 5; k++) g.fillRect(x0 + k * step, -H, step * 0.56, H + len * (0.72 + 0.28 * Math.sin(t * 1.4 + k * 0.9)));
    });
    layer(g, cam, W, H, 0.16, () => { g.strokeStyle = s.accent; g.lineWidth = unit * 0.03; g.beginPath(); g.arc(W * (left ? 0.72 : 0.28), H * 1.015, unit * 0.075 * (1 + 0.08 * Math.sin(t * 1.1)), 0, TAU); g.stroke(); });
  },
  // A printed page: hairline columns, a folio and an oversized chapter numeral.
  columns(g, { W, H, unit, cam, t, s, i, portrait }) {
    g.fillStyle = s.bg; g.fillRect(0, 0, W, H);
    layer(g, cam, W, H, 0.14, () => {
      g.fillStyle = s.second; g.font = `400 ${unit * 0.98}px "EB Garamond", "Libre Baskerville", Georgia, "DejaVu Serif", serif`; g.textAlign = "right"; g.textBaseline = "alphabetic";
      g.globalAlpha = 0.4; g.fillText(String(i + 1), W * 1.02, H * (portrait ? 0.97 : 1.04) - t * unit * 0.004); g.globalAlpha = 1; g.textAlign = "left";
    });
    layer(g, cam, W, H, 0.3, () => {
      g.strokeStyle = rgba(s.ink, 0.13); g.lineWidth = Math.max(1, unit * 0.0011);
      const step = W / (portrait ? 4 : 6);
      for (let x = -W * 2; x < W * 3; x += step) { g.beginPath(); g.moveTo(x + W * 0.06, -H * 2); g.lineTo(x + W * 0.06, H * 3); g.stroke(); }
    });
    const grow = clamp(t * 0.4 % 6);
    g.fillStyle = s.ink; g.fillRect(W * 0.06, H * 0.05, W * 0.88, Math.max(1, unit * 0.0022));
    g.fillStyle = s.accent; g.fillRect(W * 0.06, H * 0.05, W * 0.12 + W * 0.05 * grow, unit * 0.007);
  },
  // Stock with visible fibres, torn and cut sheets at the edges, and printer's marks.
  paper(g, { W, H, unit, cam, t, s, i, seed, portrait }) {
    g.fillStyle = s.bg; g.fillRect(0, 0, W, H);
    const shape = (key, colour, x, y, size, depth, rot) => layer(g, cam, W, H, depth, () => {
      const r = rng(seed * 19 + key), points = [], count = 30;
      for (let k = 0; k < count; k++) { const a = (k / count) * TAU, q = size * (0.82 + 0.16 * Math.sin(a * 2 + key) + r() * 0.05); points.push([Math.cos(a) * q, Math.sin(a) * q * 0.8]); }
      g.save(); g.translate(x, y); g.rotate(rot + Math.sin(Math.floor(t * 6) / 6 * 0.7 + key) * 0.012);
      g.shadowColor = "rgba(30,18,6,0.35)"; g.shadowBlur = unit * 0.025; g.shadowOffsetY = unit * 0.01;
      g.beginPath(); points.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); g.fillStyle = colour; g.fill(); g.restore();
    });
    const left = i % 2 === 0;
    shape(1 + i, s.second, left ? W * 0.02 : W * 0.98, H * 0.98, unit * (portrait ? 0.4 : 0.27), 0.08, 0.3);
    shape(11 + i, s.third, left ? W * 1.0 : W * 0.0, H * 0.02, unit * (portrait ? 0.3 : 0.24), 0.1, -0.5);
    shape(21 + i, s.accent, left ? W * 0.2 : W * 0.8, H * 1.04, unit * (portrait ? 0.17 : 0.11), 0.12, 0.1);
    g.fillStyle = g.createPattern(fibres(seed, "#2a1a08"), "repeat"); g.fillRect(0, 0, W, H);
    g.strokeStyle = rgba(s.ink, 0.5); g.lineWidth = unit * 0.0018;
    for (const [x, y] of [[0.045, 0.04], [0.955, 0.04], [0.045, 0.96], [0.955, 0.96]]) { const px = x * W, py = y * H, q = unit * 0.016; g.beginPath(); g.arc(px, py, q * 0.55, 0, TAU); g.moveTo(px - q, py); g.lineTo(px + q, py); g.moveTo(px, py - q); g.lineTo(px, py + q); g.stroke(); }
  },
  // Broad seventies bands bending through the frame, seen on an old tube.
  stripes(g, { W, H, unit, cam, t, s, i }) {
    g.fillStyle = s.bg; g.fillRect(0, 0, W, H);
    layer(g, cam, W, H, 0.1, () => {
      const cx = i % 2 ? W * 1.05 : -W * 0.05, cy = H * 1.02, slide = Math.sin(t * 0.25 + i) * unit * 0.02;
      [s.third, s.accent, s.second, mix(s.accent, s.bg, 0.45)].forEach((c, k) => { g.strokeStyle = c; g.lineWidth = unit * 0.068; g.beginPath(); g.arc(cx, cy, unit * (0.13 + k * 0.072) + slide, 0, TAU); g.stroke(); });
      const top = i % 2 ? W * 0.12 : W * 0.62;
      [s.accent, s.second, s.third].forEach((c, k) => { g.fillStyle = c; g.fillRect(top + k * unit * 0.075, -H, unit * 0.052, H + H * 0.045 + (2 - k) * unit * 0.03); });
    });
    const roll = wrap(t * H * 0.11, H * 1.5) - H * 0.25, band = g.createLinearGradient(0, roll, 0, roll + H * 0.2);
    band.addColorStop(0, "rgba(255,240,210,0)"); band.addColorStop(0.5, "rgba(255,240,210,0.055)"); band.addColorStop(1, "rgba(255,240,210,0)"); g.fillStyle = band; g.fillRect(0, roll, W, H * 0.2);
  },
  // Exposed structure: heavy rules, a bar code and a running tape of marks.
  rules(g, { W, H, unit, cam, t, s, i, seed, portrait }) {
    g.fillStyle = s.bg; g.fillRect(0, 0, W, H);
    layer(g, cam, W, H, 0.5, () => {
      g.strokeStyle = rgba(s.ink, 0.2); g.lineWidth = Math.max(1, unit * 0.0016);
      const step = unit * 0.125, x0 = Math.floor((cam.x - W * 1.6) / step) * step, y0 = Math.floor((cam.y - H * 1.6) / step) * step;
      g.beginPath(); for (let x = x0; x < cam.x + W * 1.6; x += step) { g.moveTo(x, y0); g.lineTo(x, y0 + H * 3.4); } for (let y = y0; y < cam.y + H * 1.6; y += step) { g.moveTo(x0, y); g.lineTo(x0 + W * 3.4, y); } g.stroke();
    });
    const tape = unit * 0.05, y = H - tape * 1.0, r = rng(seed * 3 + 2);
    g.fillStyle = s.ink; g.fillRect(0, y, W, tape); g.fillRect(0, 0, W, unit * 0.014);
    g.save(); g.beginPath(); g.rect(0, y, W, tape); g.clip(); g.fillStyle = s.bg;
    for (let x = -tape * 2 - wrap(Math.floor(t * 15) / 15 * unit * 0.12, tape * 1.2); x < W + tape; x += tape * 1.2) { g.beginPath(); g.moveTo(x, y + tape); g.lineTo(x + tape * 0.5, y + tape); g.lineTo(x + tape * 1.1, y); g.lineTo(x + tape * 0.6, y); g.closePath(); g.fill(); }
    g.restore(); g.fillStyle = s.ink;
    let x = i % 2 ? W * 0.05 : W * 0.71; const top = H * 0.035, end = x + W * 0.24;
    while (x < end) { const w = unit * (0.002 + r() * 0.009); g.fillRect(x, top, w, unit * 0.042); x += w + unit * (0.003 + r() * 0.006); }
  },
  // Soft wobbling shapes and a scatter of small toys.
  blobs(g, { W, H, unit, cam, t, s, i, seed, portrait }) {
    g.fillStyle = s.bg; g.fillRect(0, 0, W, H);
    const blob = (x, y, size, colour, depth, key) => layer(g, cam, W, H, depth, () => {
      g.beginPath();
      for (let k = 0; k <= 60; k++) { const a = (k / 60) * TAU, q = size * (1 + 0.09 * Math.sin(a * 3 + t * 0.8 + key) + 0.05 * Math.sin(a * 5 - t * 0.6 + key * 2)); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
      g.fillStyle = colour; g.fill();
    });
    const left = i % 2 === 0;
    blob(left ? W * 0.0 : W * 1.0, H * 1.0, unit * (portrait ? 0.42 : 0.34), s.second, 0.08, 1 + i);
    blob(left ? W * 1.0 : W * 0.0, 0, unit * (portrait ? 0.32 : 0.24), s.third, 0.1, 4 + i);
    blob(left ? W * 0.95 : W * 0.05, H * (portrait ? 0.9 : 0.97), unit * 0.11, mix(s.accent, s.bg, 0.35), 0.12, 7 + i);
    const r = rng(seed * 5 + i * 31);
    for (let k = 0; k < 22; k++) layer(g, cam, W, H, 0.08 + r() * 0.12, () => {
      const edge = r(), side = r(), run = r(), rim = portrait ? 0.1 : 0.08, x = (side < 0.3 ? edge * 0.05 : side < 0.6 ? 1 - edge * 0.05 : run) * W, y = (side < 0.6 ? run : side < 0.8 ? edge * rim : 1 - edge * rim) * H, a = t * (r() - 0.5) * 1.6 + r() * TAU, q = unit * (0.008 + r() * 0.01), colour = [s.accent, s.third, s.second, mix(s.ink, s.bg, 0.4)][k % 4];
      g.save(); g.translate(x, y + Math.sin(t * 1.2 + k) * unit * 0.012); g.rotate(a); g.strokeStyle = g.fillStyle = colour; g.lineWidth = q * 0.5; g.lineCap = "round"; g.beginPath();
      if (k % 3 === 0) { g.arc(0, 0, q, 0, TAU); g.stroke(); } else if (k % 3 === 1) { g.moveTo(-q, 0); g.lineTo(q, 0); g.moveTo(0, -q); g.lineTo(0, q); g.stroke(); } else { g.moveTo(-q * 1.6, 0); g.quadraticCurveTo(-q * 0.8, -q * 1.4, 0, 0); g.quadraticCurveTo(q * 0.8, q * 1.4, q * 1.6, 0); g.stroke(); }
      g.restore();
    });
  },
  // A dark room with one lamp: a pool of light, long hairline arcs and a slow glint.
  spotlight(g, { W, H, unit, cam, t, s, i }) {
    g.fillStyle = s.bg; g.fillRect(0, 0, W, H);
    layer(g, cam, W, H, 0.08, () => {
      const x = W * (0.5 + 0.12 * Math.sin(t * 0.14 + i * 1.9)), y = H * (0.42 + 0.05 * Math.cos(t * 0.11 + i)), light = g.createRadialGradient(x, y, 0, x, y, Math.hypot(W, H) * 0.56);
      light.addColorStop(0, mix(s.second, s.accent, 0.13)); light.addColorStop(0.4, s.second); light.addColorStop(1, rgba(s.second, 0)); g.fillStyle = light; g.fillRect(-W, -H, W * 3, H * 3);
    });
    layer(g, cam, W, H, 0.3, () => {
      const cx = i % 2 ? -W * 0.1 : W * 1.1, cy = H * 1.1, sweep = wrap(t * 0.22 + i * 0.4, TAU);
      for (let k = 0; k < 9; k++) {
        const q = unit * (0.5 + k * 0.085); g.lineWidth = unit * (k % 3 ? 0.0011 : 0.0024); g.strokeStyle = rgba(s.accent, k % 3 ? 0.24 : 0.42); g.beginPath(); g.arc(cx, cy, q, 0, TAU); g.stroke();
        g.strokeStyle = rgba(mix(s.accent, "#ffffff", 0.5), 0.7); g.beginPath(); g.arc(cx, cy, q, sweep + k * 0.06 + Math.PI, sweep + k * 0.06 + Math.PI + 0.34); g.stroke();
      }
    });
    const inset = unit * 0.034; g.strokeStyle = rgba(s.accent, 0.5); g.lineWidth = Math.max(1, unit * 0.0016); g.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
  },
  // Comic-shop energy: turning rays under a halftone fade.
  burst(g, { W, H, unit, cam, t, s, i }) {
    g.fillStyle = s.bg; g.fillRect(0, 0, W, H);
    const cx = W * (i % 2 ? 0.22 : 0.78), cy = H * 0.8, far = Math.hypot(W, H) * 1.8;
    layer(g, cam, W, H, 0.12, () => {
      g.fillStyle = rgba(s.third, 0.34);
      for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU + t * 0.05; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, far, a, a + TAU / 28); g.fill(); }
    });
    const dots = once(`dots-${W}x${H}-${s.second}-${i % 2}`, () => {
      const c = canvasOf(W * 1.3, H * 1.3), d = c.getContext("2d"), step = unit * 0.026; d.fillStyle = s.second;
      for (let y = 0, row = 0; y < c.height; y += step * 0.87, row++) for (let x = (row % 2) * step / 2; x < c.width; x += step) {
        const away = Math.max(0, (i % 2 ? c.width - x : x) / c.width * 0.75 + (c.height - y) / c.height) / 1.3, q = step * 0.62 * clamp(1 - away * 2.5); if (q > step * 0.06) { d.beginPath(); d.arc(x, y, q, 0, TAU); d.fill(); }
      }
      return c;
    });
    layer(g, cam, W, H, 0.2, () => g.drawImage(dots, -W * 0.15, -H * 0.15));
  },
  // Slow pools of saturated colour round one large shaded sphere.
  mesh(g, { W, H, unit, cam, t, s, i, portrait }) {
    const small = once(`mesh-${W}x${H}`, () => canvasOf(W / 6, H / 6)), d = small.getContext("2d"), w = small.width, h = small.height;
    d.globalCompositeOperation = "source-over"; d.fillStyle = s.bg; d.fillRect(0, 0, w, h);
    [[s.third, 0.16, 0.2, 0.75], [s.second, 0.88, 0.78, 0.85], [s.accent, 0.95, 0.12, 0.5], [mix(s.bg, "#000000", 0.35), 0.1, 0.95, 0.7]].forEach(([c, x, y, q], k) => {
      const px = w * (x + 0.09 * Math.sin(t * 0.3 + k * 2 + i)), py = h * (y + 0.07 * Math.cos(t * 0.25 + k * 1.4 + i * 2)), rad = Math.max(w, h) * q, m = d.createRadialGradient(px, py, 0, px, py, rad);
      m.addColorStop(0, rgba(c, 0.92)); m.addColorStop(0.5, rgba(c, 0.38)); m.addColorStop(1, rgba(c, 0)); d.fillStyle = m; d.fillRect(0, 0, w, h);
    });
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(small, 0, 0, W, H);
    layer(g, cam, W, H, 0.08, () => {
      const x = W * (i % 2 ? 0.34 : 0.66), y = H * ((portrait ? 1.0 : 1.13) + 0.008 * Math.sin(t * 0.6)), q = unit * (portrait ? 0.4 : 0.3), m = g.createRadialGradient(x - q * 0.35, y - q * 0.45, q * 0.05, x, y, q);
      m.addColorStop(0, mix(s.accent, "#ffffff", 0.35)); m.addColorStop(0.4, s.accent); m.addColorStop(0.78, s.second); m.addColorStop(1, mix(s.second, s.bg, 0.6)); g.fillStyle = m; g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill();
    });
  },
};
