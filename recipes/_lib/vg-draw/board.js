// vg-draw/board: drawing surfaces and the pen that writes on them (MIT).
//
// Shared by every recipe that draws with strokes.js: a whiteboard with wiped
// marks, sketchnote dot grid with washi tape, chalkboard with dust and a wooden
// frame, blueprint drafting grid, and a ruled notebook page. `surface` paints the
// still board once; `speckle` breaks chalk lines up; `pen` draws the marker,
// chalk or ballpoint at the tip of the stroke being drawn.

import { rgba, rng } from "../vg-scene/vg-scene.js";

export const SURFACES = ["whiteboard", "sketchnote", "chalkboard", "blueprint", "notebook"];

// How a surface's line behaves: hand jitter (pixels) and stroke weight factor.
export function hand(look, unit) {
  if (look === "blueprint") return { jitter: 0.25, weight: 0.7, slant: 0 };
  if (look === "notebook") return { jitter: unit * 0.0009, weight: 0.72, slant: 0.1 };
  return { jitter: unit * 0.0011, weight: look === "chalkboard" ? 1.15 : 1, slant: look === "sketchnote" ? 0.12 : 0 };
}

// The still board as a canvas the size of the frame.
export function surface(look, { W, H, unit, seed, board, ink, accent }) {
  if (!SURFACES.includes(look)) throw new Error(`unknown surface "${look}"`);
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d"), r = rng(seed + 41);
  g.fillStyle = board; g.fillRect(0, 0, W, H);
  if (look === "whiteboard") {
    const glare = g.createLinearGradient(0, 0, W, H);
    glare.addColorStop(0, "rgba(255,255,255,0.7)"); glare.addColorStop(0.45, "rgba(255,255,255,0)"); glare.addColorStop(1, "rgba(60,80,100,0.08)");
    g.fillStyle = glare; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 14; i++) {   // old wiped marks
      g.strokeStyle = "rgba(70,90,120,0.035)"; g.lineWidth = unit * (0.01 + r() * 0.03); g.lineCap = "round";
      const x = r() * W, y = r() * H;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + unit * 0.1, y - unit * 0.05, x + unit * (0.1 + r() * 0.2), y); g.stroke();
    }
    g.strokeStyle = "#b9c0c6"; g.lineWidth = unit * 0.028; g.strokeRect(0, 0, W, H);
    g.strokeStyle = "#e6eaed"; g.lineWidth = unit * 0.008; g.strokeRect(unit * 0.012, unit * 0.012, W - unit * 0.024, H - unit * 0.024);
  } else if (look === "sketchnote") {
    g.fillStyle = rgba(ink, 0.13);
    const step = unit * 0.036;
    for (let y = step; y < H; y += step) for (let x = step; x < W; x += step) g.fillRect(x, y, unit * 0.0028, unit * 0.0028);
    for (const [x, y, turn] of [[unit * 0.05, unit * 0.05, -0.7], [W - unit * 0.05, unit * 0.05, 0.7]]) {   // washi tape
      g.save(); g.translate(x, y); g.rotate(turn); g.fillStyle = rgba(accent, 0.55); g.fillRect(-unit * 0.08, -unit * 0.016, unit * 0.16, unit * 0.032); g.restore();
    }
  } else if (look === "chalkboard") {
    for (let i = 0; i < 60; i++) {   // chalk dust smears
      const x = r() * W, y = r() * H, rad = unit * (0.04 + r() * 0.12), smear = g.createRadialGradient(x, y, 0, x, y, rad);
      smear.addColorStop(0, "rgba(220,235,225,0.045)"); smear.addColorStop(1, "rgba(220,235,225,0)");
      g.fillStyle = smear; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    g.strokeStyle = "#8a5a30"; g.lineWidth = unit * 0.034; g.strokeRect(0, 0, W, H);
    g.strokeStyle = "#5d3a1c"; g.lineWidth = unit * 0.006; g.strokeRect(unit * 0.019, unit * 0.019, W - unit * 0.038, H - unit * 0.038);
  } else if (look === "blueprint") {
    const step = unit * 0.045;
    for (let x = 0, i = 0; x < W; x += step, i++) { g.fillStyle = i % 5 ? "rgba(255,255,255,0.09)" : "rgba(255,255,255,0.2)"; g.fillRect(x, 0, 1.5, H); }
    for (let y = 0, i = 0; y < H; y += step, i++) { g.fillStyle = i % 5 ? "rgba(255,255,255,0.09)" : "rgba(255,255,255,0.2)"; g.fillRect(0, y, W, 1.5); }
    g.strokeStyle = "rgba(255,255,255,0.7)"; g.lineWidth = unit * 0.0024;
    g.strokeRect(unit * 0.022, unit * 0.022, W - unit * 0.044, H - unit * 0.044);
    for (let x = unit * 0.1; x < W - unit * 0.05; x += unit * 0.05) { g.beginPath(); g.moveTo(x, unit * 0.022); g.lineTo(x, unit * 0.034); g.stroke(); }
  } else {
    // Notebook: pale blue rules, a red margin and punched holes; a faint fibre tooth.
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,110,90,${0.015 + r() * 0.02})`; g.fillRect(r() * W, r() * H, unit * 0.004, unit * 0.0012); }
    const rule = unit * 0.052, top = unit * 0.12;
    g.fillStyle = "rgba(92,140,196,0.32)";
    for (let y = top; y < H - unit * 0.02; y += rule) g.fillRect(0, Math.round(y), W, Math.max(1, unit * 0.0016));
    g.fillStyle = "rgba(214,72,72,0.45)";
    g.fillRect(Math.round(unit * 0.085), 0, Math.max(1, unit * 0.0018), H);
    g.fillRect(Math.round(unit * 0.091), 0, Math.max(1, unit * 0.0012), H);
    const holes = Math.max(3, Math.round(H / (unit * 0.33)));
    for (let i = 0; i < holes; i++) {
      const y = H * (i + 0.5) / holes;
      g.fillStyle = "rgba(0,0,0,0.12)"; g.beginPath(); g.arc(unit * 0.021, y + unit * 0.0015, unit * 0.0115, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#3b3a38"; g.beginPath(); g.arc(unit * 0.02, y, unit * 0.01, 0, Math.PI * 2); g.fill();
    }
  }
  return c;
}

// Chalk breaks up on the slate: a pattern to erase from the drawn layer only (null elsewhere).
export function speckle(ctx, look, seed) {
  if (look !== "chalkboard") return null;
  const tile = document.createElement("canvas");
  tile.width = tile.height = 256;
  const g = tile.getContext("2d"), r = rng(seed + 3);
  g.fillStyle = "#000";
  for (let i = 0; i < 5200; i++) { g.globalAlpha = 0.35 + r() * 0.65; g.fillRect(r() * 256, r() * 256, 1 + r() * 1.6, 1 + r() * 1.6); }
  return ctx.createPattern(tile, "repeat");
}

// The tool at the tip of the stroke being drawn. Blueprints are plotted, with no pen.
export function pen(ctx, tip, colour, look, unit) {
  if (!tip || look === "blueprint") return;
  ctx.save();
  ctx.translate(tip[0], tip[1]); ctx.rotate(-0.7);
  const s = unit * 0.001;
  ctx.shadowColor = "rgba(0,0,0,0.28)"; ctx.shadowBlur = 14 * s; ctx.shadowOffsetX = 10 * s; ctx.shadowOffsetY = 18 * s;
  if (look === "chalkboard") {
    ctx.fillStyle = "#f1f1ea"; ctx.fillRect(0, -9 * s, 74 * s, 18 * s);
  } else if (look === "notebook") {   // a ballpoint: brass tip, clear barrel, coloured cap
    ctx.fillStyle = "#b39a5c"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(16 * s, -4.5 * s); ctx.lineTo(16 * s, 4.5 * s); ctx.fill();
    ctx.fillStyle = "#e9edf0"; ctx.fillRect(15 * s, -8 * s, 150 * s, 16 * s);
    ctx.shadowColor = "transparent";
    ctx.fillStyle = colour; ctx.fillRect(20 * s, -2 * s, 140 * s, 4 * s);
    ctx.fillRect(150 * s, -9 * s, 30 * s, 18 * s);
  } else {
    ctx.fillStyle = colour; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(24 * s, -9 * s); ctx.lineTo(24 * s, 9 * s); ctx.fill();
    ctx.fillStyle = look === "sketchnote" ? "#34323a" : "#eef0f2"; ctx.fillRect(22 * s, -17 * s, 118 * s, 34 * s);
    ctx.shadowColor = "transparent";
    ctx.fillStyle = colour; ctx.fillRect(118 * s, -18 * s, 34 * s, 36 * s);
  }
  ctx.restore();
}
