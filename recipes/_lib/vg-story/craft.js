// vg-story/craft: six more simulated craft materials for the shared performance
// (MIT): felt appliqué, satin-stitch embroidery, torn-paper collage, a
// black silhouette theatre, sand on a light box and folded-paper facets.
//
// Everything here is drawn by code and imitates a material; none of it is a
// photograph of craft or stop motion. Texture and tear patterns are keyed to the
// shape, not to the frame, so they travel with the figure instead of swimming.
//
// Each factory takes the puppet page's `env` and returns draw(t).

import * as vg from "../vg-scene/vg-scene.js";
import * as stg from "./stage.js";

// ---- geometry --------------------------------------------------------------------------------------------
// A closed outline of a filled rig shape, in stage units. Lines have none.
export function outline(shape, n = 40) {
  if (shape.t === "poly") return shape.pts;
  if (shape.t === "circ" || shape.t === "ell") {
    const rx = shape.t === "circ" ? shape.r : shape.rx, ry = shape.t === "circ" ? shape.r : shape.ry;
    const c = Math.cos(shape.rot || 0), s = Math.sin(shape.rot || 0);
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
      return [shape.p[0] + x * c - y * s, shape.p[1] + x * s + y * c];
    });
  }
  if (shape.t === "cap") {
    const { a, b, r } = shape, angle = Math.atan2(b[1] - a[1], b[0] - a[0]), half = Math.max(2, Math.floor(n / 2) - 1);
    const end = (p, from) => Array.from({ length: half + 1 }, (_, i) => {
      const at = angle + from + (i / half) * Math.PI;
      return [p[0] + Math.cos(at) * r, p[1] + Math.sin(at) * r];
    });
    return [...end(a, Math.PI / 2), ...end(b, -Math.PI / 2)];
  }
  return null;
}

// `count` points spaced evenly around a closed outline, each with its inward normal.
export function around(points, count) {
  const edges = points.map((p, i) => {
    const q = points[(i + 1) % points.length];
    return { p, q, len: Math.hypot(q[0] - p[0], q[1] - p[1]) };
  });
  const total = edges.reduce((sum, e) => sum + e.len, 0);
  const turn = Math.sign(points.reduce((sum, p, i) => {
    const q = points[(i + 1) % points.length];
    return sum + p[0] * q[1] - q[0] * p[1];
  }, 0)) || 1;
  const out = [];
  let edge = 0, passed = 0;
  for (let i = 0; i < count; i++) {
    const at = (i / count) * total;
    while (edge < edges.length - 1 && passed + edges[edge].len < at) passed += edges[edge++].len;
    const { p, q, len } = edges[edge], u = len ? (at - passed) / len : 0;
    const dx = len ? (q[0] - p[0]) / len : 1, dy = len ? (q[1] - p[1]) / len : 0;
    out.push({ at: [vg.lerp(p[0], q[0], u), vg.lerp(p[1], q[1], u)], inward: [-dy * turn, dx * turn] });
  }
  return out;
}

const perimeter = (points) => points.reduce((sum, p, i) => {
  const q = points[(i + 1) % points.length];
  return sum + Math.hypot(q[0] - p[0], q[1] - p[1]);
}, 0);
const closed = (points) => {
  const path = new Path2D();
  points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  return path;
};
// A number that stays the same for one piece of one figure from frame to frame.
const keyOf = (shape) => [...`${shape.id || ""}:${shape.c}:${shape.g}:${shape.t}:${(shape.r || shape.rx || shape.pts?.length || 0)}`]
  .reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
const anchor = (env, s) => env.map(s.p || s.a || s.pts[0]);
// Where the sun hangs: inside the frame in every shape and clear of the title.
const sunAt = (env) => env.map({ portrait: [-0.66, -1.18], square: [-0.9, -1.1], landscape: [-1.15, -1.14] }[env.L.shape]);
// The longest side of a set of screen points, for trimming edges on small pieces.
const extent = (points) => Math.max(
  Math.max(...points.map((p) => p[0])) - Math.min(...points.map((p) => p[0])),
  Math.max(...points.map((p) => p[1])) - Math.min(...points.map((p) => p[1])));

// ---- felt appliqué ---------------------------------------------------------------------------------------------
export function felt(env) {
  const { ctx, W, H, unit, ST, map, colours, seed, textured, feltTile, edge, P } = env;
  const s = ST.s;
  const [BG, GROUND] = P.palette;
  const thread = (colour) => (vg.luminance(colour) > 0.2 ? vg.mix(colour, "#33160c", 0.62) : vg.mix(colour, "#fff0d2", 0.7));

  // Short stitches over the cut edge, joined by a running thread.
  function blanket(points, colour) {
    const count = Math.round((perimeter(points) * 1) / (unit * 0.017));
    if (count < 8) return;
    const long = unit * 0.011;
    ctx.strokeStyle = colour; ctx.lineWidth = Math.max(1, unit * 0.0024); ctx.lineCap = "round";
    ctx.beginPath();
    around(points, count).forEach(({ at, inward }) => {
      const x = at[0] + inward[0] * long * 0.18, y = at[1] + inward[1] * long * 0.18;
      ctx.moveTo(x, y); ctx.lineTo(x + inward[0] * long, y + inward[1] * long);
    });
    ctx.stroke();
    ctx.setLineDash([unit * 0.012, unit * 0.005]);
    ctx.stroke(closed(around(points, count).map(({ at, inward }) => [at[0] + inward[0] * long * 0.2, at[1] + inward[1] * long * 0.2])));
    ctx.setLineDash([]);
  }
  function piece(points, colour, ox, oy, { lift = 1, stitch = true, path = closed(points) } = {}) {
    ctx.save();
    ctx.shadowColor = "rgba(10,8,24,0.36)"; ctx.shadowBlur = unit * 0.008 * lift; ctx.shadowOffsetX = unit * 0.004 * lift; ctx.shadowOffsetY = unit * 0.007 * lift;
    ctx.fillStyle = colour; ctx.fill(path);
    ctx.restore();
    textured(path, feltTile, ox, oy, P.texture);
    if (stitch) blanket(points, thread(colour));
  }
  const screen = (shape) => outline(shape).map(map);

  return (t) => {
    const sc = env.stageAt(t);
    const board = new Path2D(); board.rect(0, 0, W, H);
    ctx.fillStyle = BG; ctx.fill(board); textured(board, feltTile, 0, 0, P.texture);
    const [sunX, sunY] = sunAt(env);
    const sun = Array.from({ length: 32 }, (_, i) => [sunX + Math.cos((i / 32) * Math.PI * 2) * s * 0.13, sunY + Math.sin((i / 32) * Math.PI * 2) * s * 0.13]);
    piece(sun, "#f4c04a", sunX, sunY);
    // Two felt hills, each cut from one sheet with a stitched top edge.
    for (const [lift, colour, key] of [[0.3, vg.mix(GROUND, BG, 0.45), 21], [0.12, vg.mix(GROUND, BG, 0.2), 22], [0.0, GROUND, 23]]) {
      const top = ST.ground - s * lift, r = vg.rng(seed * 5 + key), points = [];
      for (let x = -unit * 0.1; x <= W + unit * 0.2; x += s * 0.2) points.push([x, top + (r() - 0.5) * s * (lift ? 0.08 : 0.01)]);
      const path = closed([...points, [W + unit * 0.2, H + unit], [-unit * 0.1, H + unit]]);
      piece(points, colour, key * 17, 0, { stitch: false, path });
      ctx.strokeStyle = thread(colour); ctx.lineWidth = Math.max(1, unit * 0.0028); ctx.setLineDash([unit * 0.014, unit * 0.01]);
      ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + unit * 0.012) : ctx.moveTo(x, y + unit * 0.012))); ctx.stroke(); ctx.setLineDash([]);
    }
    for (const shape of sc.parts) {
      if (shape.g === "face" || shape.g === "fx" || shape.t === "line") {
        stg.paint(ctx, shape, map, s, colours[shape.c]);
        if (shape.t === "line") {   // yarn: a lighter twist along it
          ctx.setLineDash([unit * 0.006, unit * 0.008]);
          stg.paint(ctx, { ...shape, w: shape.w * 0.4 }, map, s, "rgba(255,255,255,0.45)");
          ctx.setLineDash([]);
        }
        continue;
      }
      const [ox, oy] = anchor(env, shape);
      piece(screen(shape), colours[shape.c], ox, oy);
    }
    const [hx, hy] = map(sc.joints.head);
    stg.darken(ctx, hx, hy, s, sc.darkness, "#0c0a1e");
    env.card(sc, ({ x, y, w, h, enter }) => {
      ctx.save(); ctx.globalAlpha = enter;
      const r = unit * 0.014, points = [[x + r, y], [x + w - r, y], [x + w, y + r], [x + w, y + h - r], [x + w - r, y + h], [x + r, y + h], [x, y + h - r], [x, y + r]];
      piece(points, "#f6e8c8", x, y, { lift: 1.6 });
      ctx.restore();
      return vg.readable("#f6e8c8", [P.palette[4], "#241408"]);
    });
    vg.vignette(ctx, 0.3);
  };
}

// ---- embroidery --------------------------------------------------------------------------------------------------------
export function embroidery(env) {
  const { ctx, W, H, unit, ST, map, colours, seed, tile, textured, P } = env;
  const s = ST.s, [LINEN, GROUND] = P.palette;
  const gap = Math.max(3, unit * 0.0068);
  const weave = tile(64, (g, r, n) => {
    for (let i = 0; i < n; i += 4) {
      g.fillStyle = "rgba(90,66,36,0.16)"; g.fillRect(0, i, n, 1); g.fillRect(i, 0, 1, n);
      g.fillStyle = "rgba(255,252,240,0.35)"; g.fillRect(0, i + 1, n, 1); g.fillRect(i + 1, 0, 1, n);
    }
    for (let i = 0; i < 90; i++) { g.fillStyle = "rgba(80,56,28,0.18)"; g.fillRect(r() * n, r() * n, 3, 1); }
  });
  const dark = (colour) => vg.mix(colour, "#1c0f14", 0.4);

  // Which way the satin stitches lie: across a limb, otherwise fixed per colour.
  function lie(shape) {
    if (shape.t === "cap") {
      const [ax, ay] = shape.a, [bx, by] = shape.b;
      return Math.atan2(by - ay, bx - ax) + Math.PI / 2;
    }
    return { skin: 0.55, shirt: -0.75, hair: -0.2, cloud: 0.05, goal: 0.9, leaf: 0.7, love: -0.6 }[shape.c] ?? 1.1;
  }
  function satin(points, colour, angle) {
    const path = closed(points);
    const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const reach = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + gap;
    ctx.save();
    ctx.shadowColor = "rgba(60,40,16,0.34)"; ctx.shadowBlur = unit * 0.005; ctx.shadowOffsetX = unit * 0.003; ctx.shadowOffsetY = unit * 0.004;
    ctx.fillStyle = vg.mix(colour, "#140a10", 0.12); ctx.fill(path);
    ctx.restore();
    ctx.save();
    ctx.clip(path);
    ctx.translate(cx, cy); ctx.rotate(angle);
    ctx.lineWidth = gap * 0.66; ctx.lineCap = "round";
    const light = vg.mix(colour, "#ffffff", 0.2);
    let i = 0;
    for (let y = -reach; y <= reach; y += gap, i++) {
      ctx.strokeStyle = i % 2 ? colour : light;
      ctx.beginPath(); ctx.moveTo(-reach, y); ctx.lineTo(reach, y); ctx.stroke();
    }
    ctx.restore();
  }
  function running(points, colour, width = unit * 0.0032, dash = [unit * 0.012, unit * 0.006]) {
    ctx.setLineDash(dash); ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = "round";
    ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    ctx.setLineDash([]);
  }
  function knot(x, y, colour, r = unit * 0.006) {
    ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = r * 0.35; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 3.4, 5.4); ctx.stroke();
  }
  function cross(x, y, size, colour) {
    ctx.strokeStyle = colour; ctx.lineWidth = Math.max(1, size * 0.32); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x - size / 2, y - size / 2); ctx.lineTo(x + size / 2, y + size / 2);
    ctx.moveTo(x + size / 2, y - size / 2); ctx.lineTo(x - size / 2, y + size / 2); ctx.stroke();
  }

  return (t) => {
    const sc = env.stageAt(t);
    const cloth = new Path2D(); cloth.rect(0, 0, W, H);
    ctx.fillStyle = LINEN; ctx.fill(cloth); textured(cloth, weave, 0, 0, P.texture);
    // The set is line work: stitched hills, a sun and a meadow of knots.
    for (const [lift, key, colour] of [[0.3, 31, vg.mix(GROUND, LINEN, 0.4)], [0.14, 32, vg.mix(GROUND, LINEN, 0.15)]]) {
      const points = [];
      for (let x = -unit * 0.05; x <= W + unit * 0.05; x += unit * 0.04) points.push([x, ST.ground - s * (lift + 0.07 * Math.sin(x / s * 3.1 + key))]);
      running(points, colour, unit * 0.007, [unit * 0.018, unit * 0.007]);
    }
    for (let row = 0; row < 3; row++) {
      const y = ST.ground + unit * (0.008 + row * 0.014);
      running([[-unit, y], [W + unit, y]], vg.mix(GROUND, "#10240c", row * 0.16), unit * 0.011, [unit * 0.024, unit * 0.006]);
    }
    // Little flowers below the ground rows, where the frame leaves room for them.
    const top = ST.ground + unit * 0.11, room = H - unit * 0.09 - top;
    const r = vg.rng(seed + 61), columns = Math.round(W / (unit * 0.17));
    for (let row = 0; room > 0 && row <= Math.floor(room / (unit * 0.13)); row++) {
      for (let i = 0; i < columns; i++) {
        const x = ((i + 0.5 + (row % 2) * 0.35) / columns) * (W - unit * 0.14) + unit * 0.05 + (r() - 0.5) * unit * 0.04;
        const y = top + row * unit * 0.13 + (r() - 0.5) * unit * 0.03, petal = [colours.love, colours.goal, colours.accent][(i + row) % 3];
        running([[x, y], [x + unit * 0.004, y + unit * 0.044]], GROUND, unit * 0.005, []);
        for (let k = 0; k < 5; k++) knot(x + Math.cos((k / 5) * Math.PI * 2) * unit * 0.012, y + Math.sin((k / 5) * Math.PI * 2) * unit * 0.012, petal, unit * 0.0078);
        knot(x, y, "#fff4cf", unit * 0.006);
      }
    }
    const [sunX, sunY] = sunAt(env);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      running([[sunX + Math.cos(a) * s * 0.12, sunY + Math.sin(a) * s * 0.12], [sunX + Math.cos(a) * s * 0.17, sunY + Math.sin(a) * s * 0.17]], "#d9961f", unit * 0.006, []);
    }
    satin(Array.from({ length: 28 }, (_, i) => [sunX + Math.cos((i / 28) * Math.PI * 2) * s * 0.095, sunY + Math.sin((i / 28) * Math.PI * 2) * s * 0.095]), "#f0b429", 0.8);

    for (const shape of sc.parts) {
      if (shape.g === "face") { stg.paint(ctx, shape, map, s, colours[shape.c], { grow: 0.0015 }); continue; }
      if (shape.t === "line") { running(shape.pts.map(map), dark(colours[shape.c]), Math.max(unit * 0.004, shape.w * s * 0.8), [unit * 0.014, unit * 0.005]); continue; }
      if (shape.g === "fx") { stg.paint(ctx, shape, map, s, colours[shape.c]); continue; }
      const points = outline(shape).map(map);
      satin(points, colours[shape.c], lie(shape));
      running([...points, points[0]], dark(colours[shape.c]));
    }
    const [hx, hy] = map(sc.joints.head);
    stg.darken(ctx, hx, hy, s, sc.darkness, "#1a1022");
    // A cross-stitched border finishes the sampler.
    const step = unit * 0.034, inset = unit * 0.026;
    for (let x = inset; x <= W - inset; x += step) { cross(x, inset, step * 0.5, colours.shirt); cross(x, H - inset, step * 0.5, colours.shirt); }
    for (let y = inset + step; y <= H - inset - step; y += step) { cross(inset, y, step * 0.5, colours.shirt); cross(W - inset, y, step * 0.5, colours.shirt); }
    env.card(sc, ({ x, y, w, h, enter }) => {
      ctx.save(); ctx.globalAlpha = enter;
      const patch = new Path2D(); patch.rect(x, y, w, h);
      ctx.shadowColor = "rgba(60,40,16,0.35)"; ctx.shadowBlur = unit * 0.014; ctx.shadowOffsetY = unit * 0.006;
      ctx.fillStyle = "#fbf5e6"; ctx.fill(patch);
      ctx.shadowColor = "transparent";
      textured(patch, weave, x, y, P.texture * 0.45);
      const b = unit * 0.011;
      running([[x + b, y + b], [x + w - b, y + b], [x + w - b, y + h - b], [x + b, y + h - b], [x + b, y + b]], colours.shirt);
      for (const [cx, cy] of [[x + b, y + b], [x + w - b, y + b], [x + b, y + h - b], [x + w - b, y + h - b]]) knot(cx, cy, colours.accent, unit * 0.007);
      ctx.restore();
      return vg.readable("#fbf5e6", [P.palette[4], "#24141c"]);
    });
    vg.vignette(ctx, 0.18);
  };
}

// ---- torn-paper collage ------------------------------------------------------------------------------------------------------
export function collage(env) {
  const { ctx, W, H, unit, ST, map, colours, seed, tile, textured, fibres, P } = env;
  const s = ST.s, [PAPER, GROUND] = P.palette;
  const CREAM = "#fffbee";
  // Rows of grey bars read as newsprint without containing any words.
  const newsprint = tile(192, (g, r, n) => {
    g.fillStyle = "#e8e2d2"; g.fillRect(0, 0, n, n);
    for (let y = 6; y < n; y += 9) for (let x = (y * 7) % 23; x < n;) {
      const w = 6 + r() * 20; g.fillStyle = `rgba(50,44,40,${0.32 + r() * 0.24})`; g.fillRect(x, y, w, 3.2); x += w + 4;
    }
  });
  const stripes = tile(64, (g, r, n) => { g.fillStyle = "rgba(255,248,230,0.4)"; for (let x = 0; x < n; x += 16) g.fillRect(x, 0, 6, n); });
  const spots = tile(64, (g, r, n) => {
    g.fillStyle = "rgba(255,248,230,0.34)";
    for (let y = 8; y < n; y += 16) for (let x = 8 + ((y / 16) % 2) * 8; x < n; x += 16) { g.beginPath(); g.arc(x, y, 3.4, 0, Math.PI * 2); g.fill(); }
  });
  const patterns = { shirt: stripes, shirtShade: stripes, pants: spots, hair: newsprint, cloud: newsprint, brickShade: newsprint };

  // Jitter is taken at fixed fractions of the outline, so a tear keeps its shape.
  function torn(points, key, amount, count = 44) {
    const r = vg.rng(seed + key);
    return around(points, count).map(({ at, inward }) => {
      const d = (r() - 0.5) * amount;
      return [at[0] + inward[0] * d, at[1] + inward[1] * d];
    });
  }
  function scrap(points, colour, key, { rim = unit * 0.009, pattern = null, ox = 0, oy = 0, amount = unit * 0.009, lift = 1 } = {}) {
    const size = extent(points);
    rim = Math.min(rim, size * 0.06);
    const path = closed(torn(points, key, Math.min(amount, size * 0.07)));
    ctx.save();
    ctx.shadowColor = "rgba(40,28,18,0.34)"; ctx.shadowBlur = unit * 0.006 * lift; ctx.shadowOffsetX = unit * 0.005 * lift; ctx.shadowOffsetY = unit * 0.008 * lift;
    ctx.fillStyle = CREAM; ctx.fill(path);
    if (rim) { ctx.strokeStyle = CREAM; ctx.lineWidth = rim; ctx.lineJoin = "round"; ctx.stroke(path); }
    ctx.restore();
    ctx.fillStyle = colour; ctx.fill(path);
    if (pattern) textured(path, pattern, ox, oy, pattern === newsprint ? 0.42 : 1);
    textured(path, fibres, ox, oy, P.texture);
  }
  const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  function tape(x, y, angle) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    ctx.fillStyle = "rgba(226,204,142,0.72)"; ctx.fillRect(-unit * 0.05, -unit * 0.016, unit * 0.1, unit * 0.032);
    ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(-unit * 0.05, -unit * 0.01, unit * 0.1, unit * 0.006);
    ctx.restore();
  }

  return (t) => {
    const sc = env.stageAt(t);
    const page = new Path2D(); page.rect(0, 0, W, H);
    ctx.fillStyle = PAPER; ctx.fill(page); textured(page, fibres, 0, 0, P.texture);
    // Torn cuttings pasted around the page, then hills of coloured paper.
    const r = vg.rng(seed + 71);
    const spotsAt = [[0.06, 0.28, 0.24, 0.2], [0.76, 0.34, 0.26, 0.15], [0.16, 0.52, 0.16, 0.12], [0.8, 0.04, 0.17, 0.2], [0.02, 0.04, 0.12, 0.16]];
    spotsAt.forEach(([x, y, w, h], i) => {
      ctx.save();
      ctx.translate(x * W + (w * W) / 2, y * H + (h * H) / 2); ctx.rotate((r() - 0.5) * 0.18);
      scrap(box(-(w * W) / 2, -(h * H) / 2, w * W, h * H), "#e8e2d2", 400 + i, { rim: 0, pattern: newsprint, amount: unit * 0.02 });
      ctx.restore();
    });
    const [sunX, sunY] = sunAt(env);
    scrap(Array.from({ length: 24 }, (_, i) => [sunX + Math.cos((i / 24) * Math.PI * 2) * s * 0.13, sunY + Math.sin((i / 24) * Math.PI * 2) * s * 0.13]), "#f0a63a", 501, { ox: sunX, oy: sunY, lift: 2 });
    for (const [lift, colour, key, pattern] of [[0.3, vg.mix(GROUND, PAPER, 0.45), 11, newsprint], [0.14, vg.mix(GROUND, PAPER, 0.18), 12, spots], [0.0, GROUND, 13, null]]) {
      const top = ST.ground - s * lift, rough = vg.rng(seed + key), points = [];
      for (let x = -unit * 0.1; x <= W + unit * 0.2; x += unit * 0.035) points.push([x, top + (rough() - 0.5) * unit * 0.012 - Math.sin(x / s * 2.4 + key) * s * (lift ? 0.06 : 0)]);
      const path = closed([...points, [W + unit * 0.2, H + unit], [-unit * 0.1, H + unit]]);
      ctx.save();
      ctx.shadowColor = "rgba(40,28,18,0.3)"; ctx.shadowBlur = unit * 0.012; ctx.shadowOffsetY = -unit * 0.004;
      ctx.fillStyle = CREAM; ctx.fill(path);
      ctx.restore();
      ctx.save(); ctx.translate(0, unit * 0.007); ctx.fillStyle = colour; ctx.fill(path);
      if (pattern) textured(path, pattern, key * 13, 0, 0.3);
      textured(path, fibres, key * 29, 0, P.texture); ctx.restore();
    }
    for (const shape of sc.parts) {
      if (shape.g === "face" || shape.g === "fx" || shape.t === "line") { stg.paint(ctx, shape, map, s, colours[shape.c]); continue; }
      const [ox, oy] = anchor(env, shape);
      scrap(outline(shape).map(map), colours[shape.c], keyOf(shape), { pattern: patterns[shape.c] || null, ox, oy, rim: unit * 0.007, amount: unit * 0.006 });
    }
    const [hx, hy] = map(sc.joints.head);
    stg.darken(ctx, hx, hy, s, sc.darkness, "#1c1430");
    env.card(sc, ({ x, y, w, h, enter, key }) => {
      ctx.save(); ctx.globalAlpha = enter;
      scrap(box(x, y, w, h), "#fffdf4", 700 + key, { rim: unit * 0.006, amount: unit * 0.008, lift: 2 });
      tape(x + unit * 0.02, y + unit * 0.004, -0.62);
      tape(x + w - unit * 0.02, y + unit * 0.004, 0.62);
      ctx.restore();
      return vg.readable("#fffdf4", [P.palette[4], "#1d1622"]);
    });
    vg.vignette(ctx, 0.2);
  };
}

// ---- silhouette theatre --------------------------------------------------------------------------------------------------------------
export function silhouette(env) {
  const { ctx, W, H, unit, ST, map, seed, textured, fibres, P } = env;
  const s = ST.s, [SKY, FAR, , GOLD, INK] = P.palette;
  const GLOW = "#ffe9b0";

  function arch() {
    const side = unit * 0.036, crown = unit * 0.03, spring = unit * 0.16;
    const opening = new Path2D();
    opening.moveTo(side, H - side);
    opening.lineTo(side, spring);
    opening.quadraticCurveTo(side, crown, W * 0.22, crown);
    opening.lineTo(W * 0.78, crown);
    opening.quadraticCurveTo(W - side, crown, W - side, spring);
    opening.lineTo(W - side, H - side);
    opening.closePath();
    const frame = new Path2D(); frame.rect(0, 0, W, H); frame.addPath(opening);
    ctx.fillStyle = INK; ctx.fill(frame, "evenodd");
    ctx.lineWidth = unit * 0.004; ctx.strokeStyle = GOLD; ctx.stroke(opening);
    ctx.fillStyle = GOLD;
    for (const [x, y] of [[side / 2, H - side / 2], [W - side / 2, H - side / 2], [side / 2, side / 2], [W - side / 2, side / 2]]) {
      ctx.beginPath(); ctx.arc(x, y, unit * 0.007, 0, Math.PI * 2); ctx.fill();
    }
  }

  function tree(x, y, tall, colour) {
    ctx.fillStyle = colour;
    ctx.fillRect(x - tall * 0.03, y - tall * 0.45, tall * 0.06, tall * 0.45);
    for (const [dx, dy, r] of [[0, -0.74, 0.26], [-0.18, -0.58, 0.18], [0.19, -0.6, 0.19]]) {
      ctx.beginPath(); ctx.arc(x + dx * tall, y + dy * tall, r * tall, 0, Math.PI * 2); ctx.fill();
    }
  }

  return (t) => {
    const sc = env.stageAt(t);
    const sky = ctx.createLinearGradient(0, 0, 0, ST.ground);
    sky.addColorStop(0, vg.mix(SKY, "#1c0a3c", 0.55)); sky.addColorStop(0.55, SKY); sky.addColorStop(1, "#ffd584");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    const all = new Path2D(); all.rect(0, 0, W, H); textured(all, fibres, 0, 0, P.texture * 0.35);
    const [sunX, sunY] = [W / 2 + s * 0.15, ST.ground - s * 0.62];
    const halo = ctx.createRadialGradient(sunX, sunY, s * 0.2, sunX, sunY, s * 1.1);
    halo.addColorStop(0, "rgba(255,236,170,0.9)"); halo.addColorStop(1, "rgba(255,236,170,0)");
    ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
    for (const [lift, mixTo, key] of [[0.28, 0.15, 3], [0.1, 0.5, 4]]) {
      const colour = vg.mix(FAR, INK, mixTo), r = vg.rng(seed + key);
      ctx.fillStyle = colour; ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W + unit * 0.05; x += unit * 0.04) ctx.lineTo(x, ST.ground - s * (lift + 0.08 * Math.sin(x / s * 2.3 + key * 2)));
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 7; i++) {
        const x = (i / 6) * W + (r() - 0.5) * unit * 0.1;
        if (Math.abs(x - ST.cx) > s * 0.6) tree(x, ST.ground - s * (lift - 0.04), s * (0.18 + r() * 0.18), colour);
      }
    }
    ctx.fillStyle = INK; ctx.fillRect(0, ST.ground, W, H - ST.ground);
    const blades = vg.rng(seed + 88);
    ctx.strokeStyle = INK; ctx.lineCap = "round";
    for (let i = 0; i < 150; i++) {
      const x = blades() * W, tall = unit * (0.008 + blades() * 0.028), sway = (blades() - 0.5) * unit * 0.02 + Math.sin(sc.time * 1.4 + i) * unit * 0.002;
      ctx.lineWidth = unit * 0.003;
      ctx.beginPath(); ctx.moveTo(x, ST.ground + 1); ctx.quadraticCurveTo(x, ST.ground - tall * 0.6, x + sway, ST.ground - tall); ctx.stroke();
    }
    // Black figures with a thin lamp-lit rim, so a limb crossing the body still reads.
    const fill = (shape) => (shape.c === "goal" ? GOLD : shape.c === "love" ? "#d8365a" : INK);
    for (const group of stg.groups(sc.parts)) {
      const lit = group.shapes.filter((x) => x.g !== "face" && x.g !== "fx" && x.g !== "bubble" && x.t !== "line");
      for (const x of lit) stg.paint(ctx, x, map, s, "rgba(255,226,160,0.8)", { grow: 0.007 });
      for (const x of group.shapes) {
        if (x.g === "face") stg.paint(ctx, x, map, s, GLOW, { grow: 0.001 });
        else if (x.g === "bubble") stg.paint(ctx, x, map, s, GLOW, { grow: 0.006 });
        else if (x.g === "fx") stg.paint(ctx, x, map, s, x.c === "water" ? INK : x.c === "goal" ? GOLD : GLOW);
        else stg.paint(ctx, x, map, s, fill(x));
      }
    }
    const [hx, hy] = map(sc.joints.head);
    stg.darken(ctx, hx, hy, s, sc.darkness, "#0a0414");
    arch();
    env.card(sc, ({ x, y, w, h, enter }) => {
      ctx.save(); ctx.globalAlpha = enter * 0.96;
      vg.roundRect(ctx, x, y, w, h, unit * 0.012); ctx.fillStyle = INK; ctx.fill();
      ctx.lineWidth = unit * 0.004; ctx.strokeStyle = GOLD; ctx.stroke();
      vg.roundRect(ctx, x + unit * 0.009, y + unit * 0.009, w - unit * 0.018, h - unit * 0.018, unit * 0.008);
      ctx.lineWidth = unit * 0.0014; ctx.stroke();
      ctx.restore();
      return "#fff0cc";
    });
  };
}

// ---- sand on a light box ------------------------------------------------------------------------------------------------------------------------
export function sand(env) {
  const { ctx, W, H, unit, ST, map, seed, tile, textured, P } = env;
  const s = ST.s, [GLASS, EDGE, , , SAND] = P.palette;
  const LIGHT = "#fff1cc";
  const grains = tile(256, (g, r, n) => {
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = r() > 0.32 ? vg.rgba(SAND, 0.35 + r() * 0.65) : "rgba(255,232,180,0.3)";
      const size = 0.8 + r() * 1.8;
      g.fillRect(r() * n, r() * n, size, size);
    }
  });
  const speck = Math.max(1, unit * 0.0022);
  function scatter(points, key, spread, count, alpha) {
    const r = vg.rng(key);
    ctx.fillStyle = vg.rgba(SAND, alpha);
    around(points, count).forEach(({ at, inward }) => {
      const d = (r() - 0.72) * spread, along = (r() - 0.5) * spread * 0.5;
      ctx.fillRect(at[0] + inward[0] * d - inward[1] * along, at[1] + inward[1] * d + inward[0] * along, speck * (0.5 + r()), speck * (0.5 + r()));
    });
  }
  function pile(points, key, ox, oy, density = 0.78) {
    const path = closed(points);
    // A finger-cleared halo separates this part from the one behind it.
    const size = extent(points);
    ctx.strokeStyle = vg.rgba(LIGHT, 0.75); ctx.lineWidth = Math.min(unit * 0.011, size * 0.08); ctx.lineJoin = "round"; ctx.stroke(path);
    ctx.fillStyle = vg.rgba(SAND, density * 0.72); ctx.fill(path);
    textured(path, grains, ox, oy, density);
    scatter(points, key, Math.min(unit * 0.016, size * 0.14), Math.min(260, Math.round(perimeter(points) / speck / 1.6)), density);
  }

  return (t) => {
    const sc = env.stageAt(t);
    const step = Math.floor(sc.time * P.cadence);   // loose grains settle anew with each held pose
    const glow = ctx.createRadialGradient(W / 2, H * 0.52, unit * 0.1, W / 2, H * 0.52, Math.hypot(W, H) * 0.6);
    glow.addColorStop(0, LIGHT); glow.addColorStop(0.5, GLASS); glow.addColorStop(1, EDGE);
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    const dust = vg.rng(seed + 19);
    ctx.fillStyle = vg.rgba(SAND, 0.4);
    for (let i = 0; i < Math.round(2600 * P.texture); i++) ctx.fillRect(dust() * W, dust() * H, speck * dust(), speck * dust());
    // Hills are single sweeps of a finger through sand; the ground is a heap.
    ctx.lineCap = "round";
    for (const [lift, key, width] of [[0.34, 2, 0.02], [0.17, 3, 0.036]]) {
      const points = [];
      for (let x = -unit * 0.05; x <= W + unit * 0.05; x += unit * 0.03) points.push([x, ST.ground - s * (lift + 0.07 * Math.sin(x / s * 2.2 + key))]);
      ctx.strokeStyle = vg.rgba(SAND, 0.2); ctx.lineWidth = unit * width;
      ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      const band = [...points, ...points.slice().reverse().map(([x, y]) => [x, y + unit * width * 0.7])];
      textured(closed(band), grains, key * 31, 0, 0.45);
    }
    const heap = [];
    for (let x = -unit * 0.1; x <= W + unit * 0.2; x += unit * 0.05) heap.push([x, ST.ground + Math.sin(x / s * 7) * unit * 0.004]);
    const depth = Math.min(unit * 0.16, H - ST.ground);
    const band = closed([...heap, [W + unit * 0.2, ST.ground + depth], [-unit * 0.1, ST.ground + depth * 0.7]]);
    ctx.fillStyle = vg.rgba(SAND, 0.5); ctx.fill(band); textured(band, grains, 0, ST.ground, 0.85);
    scatter(heap.concat([[W + unit * 0.2, ST.ground + depth], [-unit * 0.1, ST.ground + depth * 0.7]]), seed + 5, unit * 0.05, 900, 0.75);
    ctx.strokeStyle = vg.rgba(LIGHT, 0.55); ctx.lineWidth = unit * 0.006;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      for (let x = -unit * 0.05; x <= W + unit * 0.05; x += unit * 0.03) ctx.lineTo(x, ST.ground + depth * i * 0.2 + Math.sin(x / s * 4 + i) * unit * 0.007);
      ctx.stroke();
    }
    let n = 0;
    for (const shape of sc.parts) {
      n++;
      if (shape.g === "face") { stg.paint(ctx, shape, map, s, LIGHT, { grow: 0.0025 }); continue; }
      if (shape.g === "bubble") { stg.paint(ctx, shape, map, s, vg.rgba(SAND, 0.8), { grow: 0.01 }); stg.paint(ctx, shape, map, s, LIGHT); continue; }
      if (shape.t === "line") { ctx.setLineDash([speck * 2, speck * 2.6]); stg.paint(ctx, shape, map, s, vg.rgba(SAND, 0.85)); ctx.setLineDash([]); continue; }
      if (shape.g === "fx") { stg.paint(ctx, shape, map, s, vg.rgba(SAND, 0.7)); continue; }
      const [ox, oy] = anchor(env, shape);
      const density = shape.c === "cloud" ? 0.5 : shape.c === "skin" ? 0.4 : shape.c === "shirt" || shape.c === "shirtShade" ? 0.68 : 0.92;
      pile(outline(shape).map(map), seed * 13 + step * 101 + n, ox, oy, density);
    }
    const [hx, hy] = map(sc.joints.head);
    stg.darken(ctx, hx, hy, s, sc.darkness, "#1a0c02");
    ctx.lineWidth = unit * 0.034; ctx.strokeStyle = "#2c1a0c"; ctx.strokeRect(0, 0, W, H);
    env.card(sc, ({ x, y, w, h, enter }) => {
      ctx.save(); ctx.globalAlpha = enter;
      vg.roundRect(ctx, x, y, w, h, unit * 0.03); ctx.fillStyle = "rgba(255,246,222,0.93)"; ctx.fill();
      ctx.lineWidth = unit * 0.004; ctx.strokeStyle = vg.rgba(SAND, 0.7); ctx.stroke();
      scatter([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], seed + 99, unit * 0.014, 320, 0.7);
      ctx.restore();
      return vg.readable("#fff6de", [SAND, "#2a1606"]);
    });
    vg.vignette(ctx, 0.35);
  };
}

// ---- folded-paper facets --------------------------------------------------------------------------------------------------------------------------------
export function origami(env) {
  const { ctx, W, H, unit, ST, map, colours, textured, fibres, P } = env;
  const s = ST.s, [SKY, GROUND] = P.palette;
  const light = [-0.55, -0.83];   // from the upper left
  const shade = (colour, amount) => (amount > 0 ? vg.mix(colour, "#ffffff", amount * 0.3) : vg.mix(colour, "#180c30", -amount * 0.34));
  const sides = { circ: 8, ell: 8, cap: 6 };

  // One piece of paper folded from a point to every corner: each facet catches
  // the light according to the way its outer edge faces.
  function folded(points, colour, { lift = 1, fold = null } = {}) {
    const path = closed(points);
    ctx.save();
    ctx.shadowColor = "rgba(30,16,40,0.3)"; ctx.shadowBlur = unit * 0.006 * lift; ctx.shadowOffsetX = unit * 0.006 * lift; ctx.shadowOffsetY = unit * 0.009 * lift;
    ctx.fillStyle = colour; ctx.fill(path);
    ctx.restore();
    const cx = points.reduce((sum, p) => sum + p[0], 0) / points.length, cy = points.reduce((sum, p) => sum + p[1], 0) / points.length;
    const peak = fold || [cx + (points[0][0] - cx) * 0.18, cy + (points[0][1] - cy) * 0.18];
    ctx.lineWidth = Math.max(1, unit * 0.0012); ctx.lineJoin = "round";
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length], mx = (p[0] + q[0]) / 2 - cx, my = (p[1] + q[1]) / 2 - cy, len = Math.hypot(mx, my) || 1;
      const facet = closed([peak, p, q]);
      ctx.fillStyle = shade(colour, (mx / len) * light[0] + (my / len) * light[1]);
      ctx.fill(facet);
      ctx.strokeStyle = "rgba(255,255,255,0.34)"; ctx.beginPath(); ctx.moveTo(peak[0], peak[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
    });
    textured(path, fibres, cx, cy, P.texture * 0.8);
  }

  return (t) => {
    const sc = env.stageAt(t);
    const sky = ctx.createLinearGradient(0, 0, 0, ST.ground);
    sky.addColorStop(0, vg.mix(SKY, "#ffffff", 0.05)); sky.addColorStop(1, vg.mix(SKY, "#ffffff", 0.5));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    const all = new Path2D(); all.rect(0, 0, W, H); textured(all, fibres, 0, 0, P.texture * 0.6);
    const [sunX, sunY] = sunAt(env);
    folded(Array.from({ length: 8 }, (_, i) => [sunX + Math.cos((i / 8) * Math.PI * 2) * s * 0.14, sunY + Math.sin((i / 8) * Math.PI * 2) * s * 0.14]), "#f7b93e", { lift: 2, fold: [sunX, sunY] });
    // Mountains: one fold down the ridge gives a lit face and a shaded face.
    [[-1.35, 0.52], [-0.62, 0.34], [0.78, 0.46], [1.5, 0.6], [-2.2, 0.4], [2.35, 0.36]].forEach(([x, tall], i) => {
      const [px, base] = map([x, 0]), h = tall * s, w = h * 1.05, colour = vg.mix(GROUND, SKY, i % 2 ? 0.55 : 0.35);
      ctx.fillStyle = shade(colour, 0.7); ctx.fill(closed([[px - w, base], [px, base - h], [px + w * 0.08, base]]));
      ctx.fillStyle = shade(colour, -0.45); ctx.fill(closed([[px + w * 0.08, base], [px, base - h], [px + w, base]]));
    });
    const pleat = unit * 0.13;
    for (let x = 0, i = 0; x < W; x += pleat, i++) {
      ctx.fillStyle = shade(GROUND, i % 2 ? 0.35 : -0.15); ctx.fill(closed([[x, ST.ground], [x + pleat + 1, ST.ground], [x + (i % 2 ? 0 : pleat), H]]));
      ctx.fillStyle = shade(GROUND, i % 2 ? -0.28 : 0.15); ctx.fill(closed([[x + (i % 2 ? 0 : pleat), H], [x + (i % 2 ? pleat + 1 : 0), ST.ground], [x + (i % 2 ? pleat + 1 : 0), H]]));
    }
    for (const shape of sc.parts) {
      if (shape.g === "face" || shape.g === "fx" || shape.t === "line") { stg.paint(ctx, shape, map, s, colours[shape.c]); continue; }
      const points = outline(shape, sides[shape.t] || 8).map(map);
      folded(points, colours[shape.c]);
    }
    const [hx, hy] = map(sc.joints.head);
    stg.darken(ctx, hx, hy, s, sc.darkness, "#140c28");
    env.card(sc, ({ x, y, w, h, enter }) => {
      ctx.save(); ctx.globalAlpha = enter;
      const ear = unit * 0.036;
      ctx.shadowColor = "rgba(30,16,40,0.3)"; ctx.shadowBlur = unit * 0.014; ctx.shadowOffsetY = unit * 0.008;
      ctx.fillStyle = "#fffdf8"; ctx.fill(closed([[x, y], [x + w - ear, y], [x + w, y + ear], [x + w, y + h], [x, y + h]]));
      ctx.shadowColor = "transparent";
      ctx.fillStyle = vg.mix(colours.accent, "#ffffff", 0.45); ctx.fill(closed([[x + w - ear, y], [x + w - ear, y + ear], [x + w, y + ear]]));
      ctx.restore();
      return vg.readable("#fffdf8", [P.palette[4], "#1d1622"]);
    });
  };
}
