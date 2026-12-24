// vg-film/transitions: ways from one picture to the next (MIT).
//
// Each takes (g, A, B, k, env): both shots already drawn on plates, progress 0 to 1, and
// env = { W, H, unit, from, to, colours, shape, vertical, seed }, where from/to are the relay
// object's place in each shot. All are pure functions of k.
import { clamp, ease, lerp, rng } from "../vg-scene/vg-scene.js";

export function shapePath(g, shape, x, y, radius) {
  const r = Math.max(0, radius);   // overshooting eases start a hair below zero
  g.beginPath();
  if (shape === "square") g.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8);
  else if (shape === "diamond") { g.moveTo(x, y - r * 1.25); g.lineTo(x + r * 1.25, y); g.lineTo(x, y + r * 1.25); g.lineTo(x - r * 1.25, y); g.closePath(); }
  else g.arc(x, y, r, 0, Math.PI * 2);
}
const reach = (W, H, x, y) => Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) * 1.45;

// Both pictures slide past the lens with real motion blur: sub-frame samples averaged.
function slide(g, A, B, k, { W, H, vertical, reverse }) {
  const at = (q) => ease.inOutExpo(clamp(q)), span = vertical ? H : W, sign = reverse ? -1 : 1;
  const speed = Math.abs(at(k + 0.03) - at(k - 0.03)) * span, samples = Math.min(16, 1 + Math.floor(speed / 24));
  for (let i = 0; i < samples; i++) {
    const e = at(k + (samples > 1 ? (i / (samples - 1) - 0.5) * 0.045 : 0)) * span * sign;
    g.globalAlpha = 1 / (i + 1);
    const other = span * sign;
    if (vertical) { g.drawImage(A, 0, -e); g.drawImage(B, 0, other - e); } else { g.drawImage(A, -e, 0); g.drawImage(B, other - e, 0); }
  }
  g.globalAlpha = 1;
}

export const TRANSITIONS = {
  cut(g, A, B, k) { g.drawImage(k < 0.5 ? A : B, 0, 0); },
  carry: slide,
  // The relay object opens until the next shot fills the frame.
  iris(g, A, B, k, { W, H, unit, from, shape, colours }) {
    g.drawImage(A, 0, 0);
    const e = ease.inOutCubic(k), far = reach(W, H, from.x, from.y);
    shapePath(g, shape, from.x, from.y, lerp(from.r, far, ease.inOutCubic(clamp(k * 1.12)))); g.fillStyle = colours[1]; g.fill();
    g.save(); shapePath(g, shape, from.x, from.y, lerp(0, far, e * e)); g.clip(); g.drawImage(B, 0, 0); g.restore();
  },
  // The camera goes through the picture, towards the relay object.
  push(g, A, B, k, { W, H, from }) {
    const e = ease.inOutCubic(k), into = 1 + 3.2 * e * e, grow = lerp(0.72, 1, ease.outCubic(clamp(k / 0.42)));   // full size before the first picture clears, so its edge never shows
    g.save(); g.translate(W / 2, H / 2); g.scale(grow, grow); g.translate(-W / 2, -H / 2);
    g.drawImage(B, -W * 0.25, -H * 0.25, W * 1.5, H * 1.5); g.drawImage(B, 0, 0); g.restore();
    const samples = 5;
    for (let i = 0; i < samples; i++) {
      const s = into * (1 + i * 0.03 * e);
      g.save(); g.globalAlpha = (1 - ease.inOutCubic(clamp((k - 0.25) / 0.5))) / (i ? 1.9 : 1);
      g.translate(from.x, from.y); g.scale(s, s); g.translate(-from.x, -from.y); g.drawImage(A, 0, 0); g.restore();
    }
  },
  // Thick slabs of colour cross close to the lens; the shot changes behind them.
  slab(g, A, B, k, { W, H, colours, vertical }) {
    const lean = 0.35, count = colours.length, width = (vertical ? H : W) * 0.62, long = Math.hypot(W, H);
    const total = (vertical ? H : W) + width * count + long * lean * 2;
    const head = lerp(0, total, ease.inOutCubic(k));
    g.drawImage(A, 0, 0);
    const edge = (offset) => {
      g.beginPath();
      const p = head - offset, a = p + long * lean * 0.5, b = p - long * lean * 0.5;
      if (vertical) { g.moveTo(-W, H - a); g.lineTo(W * 2, H - b - long * lean); g.lineTo(W * 2, H * 3); g.lineTo(-W, H * 3); }
      else { g.moveTo(a - long * lean, -10); g.lineTo(b - long * lean, H + 10); g.lineTo(-W * 3, H + 10); g.lineTo(-W * 3, -10); }
      g.closePath();
    };
    colours.forEach((c, i) => { edge(i * width * 0.55); g.fillStyle = c; g.fill(); });
    g.save(); edge(count * width * 0.55); g.clip(); g.drawImage(B, 0, 0); g.restore();
  },
  // A new sheet is laid over the old one, with the shadow of its edge.
  sheet(g, A, B, k, { W, H, unit, vertical }) {
    const e = ease.outCubic(k), dx = vertical ? 0 : (1 - e) * W * 1.06, dy = vertical ? (1 - e) * H * 1.06 : 0;
    g.drawImage(A, 0, 0);
    g.fillStyle = `rgba(20,12,4,${0.28 * e})`; g.fillRect(0, 0, W, H);
    g.save(); g.translate(W / 2, H / 2); g.rotate((1 - e) * 0.05); g.translate(-W / 2, -H / 2);
    g.shadowColor = "rgba(20,12,4,0.5)"; g.shadowBlur = unit * 0.05; g.drawImage(B, dx, dy); g.restore();
  },
  // A blade of light passes and leaves the next picture behind it.
  sweep(g, A, B, k, { W, H, colours }) {
    const e = ease.inOutSine(k), band = W * 0.5, x = lerp(-band * 1.4, W + band * 1.4, e), slices = 24;
    g.drawImage(A, 0, 0);
    for (let i = 0; i < slices; i++) {
      const left = x - band + (i / slices) * band * 2;
      if (left > W || left + band * 2 / slices < 0) continue;
      const w = Math.min(W, left + band * 2 / slices + 1) - Math.max(0, left), sx = Math.max(0, left);
      g.globalAlpha = 1 - (i + 1) / slices; if (w > 0) g.drawImage(B, sx, 0, w, H, sx, 0, w, H);
    }
    g.globalAlpha = 1;
    if (x - band > 0) g.drawImage(B, 0, 0, Math.min(W, x - band + 1), H, 0, 0, Math.min(W, x - band + 1), H);
    const light = g.createLinearGradient(x - band * 0.5, 0, x + band * 0.5, 0), c = colours[0];
    light.addColorStop(0, c + "00"); light.addColorStop(0.5, c + "66"); light.addColorStop(1, c + "00");
    g.save(); g.globalCompositeOperation = "screen"; g.fillStyle = light; g.fillRect(0, 0, W, H); g.restore();
  },
  // The tape slips: bands of picture jump sideways before the next one locks in.
  slip(g, A, B, k, { W, H, seed }) {
    const step = Math.floor(k * 9), r = rng(seed * 131 + step), force = Math.sin(clamp(k) * Math.PI);
    let y = 0;
    while (y < H) {
      const h = Math.min(H - y, H * (0.02 + r() * 0.12)), source = r() < k ? B : A, dx = (r() - 0.5) * W * 0.36 * force;
      g.drawImage(source, 0, y, W, h, dx, y, W, h);
      g.drawImage(source, 0, y, W, h, dx + (dx > 0 ? -W : W), y, W, h);
      y += h;
    }
    g.fillStyle = `rgba(255,244,220,${0.16 * force})`; g.fillRect(0, H * r(), W, H * 0.02);
  },
};
