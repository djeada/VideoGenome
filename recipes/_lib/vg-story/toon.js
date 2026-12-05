// vg-story/toon: four drawn-cartoon painters for the shared performance (MIT):
// rubber hose, anime-style cel shading, flat vector and single-weight line art.
// They change only how rig shapes and the set are painted, never the acting.
//
// Each factory takes the story page's `env` (canvas, stage, colours, copy blocks
// and helpers) and returns draw(t).

import * as vg from "../vg-scene/vg-scene.js";
import * as stg from "./stage.js";
import * as rig from "./rig.js";

const FIGURE = new Set(["body", "face"]);
// Shapes behind the character, and shapes in front of it, in the rig's order.
function aroundFigure(parts) {
  let first = parts.findIndex((p) => FIGURE.has(p.g));
  let last = parts.length - 1;
  while (last >= 0 && !FIGURE.has(parts[last].g)) last--;
  if (first < 0) first = parts.length;
  return { behind: parts.slice(0, first), figure: parts.slice(first, last + 1), front: parts.slice(last + 1) };
}
// The two eyes of faceParts(): its first and third shapes.
const isEye = (s) => s.g === "face" && s.t === "ell" && Math.abs(s.rx / s.ry - 0.714) < 0.01;
const segment = (a, b, u) => [vg.lerp(a[0], b[0], u), vg.lerp(a[1], b[1], u)];

// ---- 1930s rubber hose ---------------------------------------------------------------------------------
export function rubberHose(env) {
  const { ctx, unit, ST, map, mono, P } = env;
  const ink = "#15110f", cream = "#f3ecd9", grey = "#8d877b";
  const s = ST.s;

  // One boneless limb: a smooth curve that passes through the joint.
  function hose(a, joint, b, width, colour = ink) {
    const control = [2 * joint[0] - (a[0] + b[0]) / 2, 2 * joint[1] - (a[1] + b[1]) / 2];
    const [ax, ay] = map(a), [cx, cy] = map(control), [bx, by] = map(b);
    ctx.lineCap = "round"; ctx.strokeStyle = colour; ctx.lineWidth = width * s;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(cx, cy, bx, by); ctx.stroke();
  }
  function blob(p, rx, ry, fill, rot = 0, line = 0.012) {
    const [x, y] = map(p);
    ctx.beginPath(); ctx.ellipse(x, y, rx * s, ry * s, rot, 0, Math.PI * 2);
    ctx.fillStyle = fill; ctx.fill();
    if (line) { ctx.lineWidth = line * s; ctx.strokeStyle = ink; ctx.stroke(); }
  }
  function glove(elbow, hand) {
    const a = Math.atan2(hand[1] - elbow[1], hand[0] - elbow[0]);
    const along = (d, side = 0) => [hand[0] + Math.cos(a) * d - Math.sin(a) * side, hand[1] + Math.sin(a) * d + Math.cos(a) * side];
    blob(along(-0.045), 0.026, 0.05, cream, a);                       // flared cuff
    for (const side of [-0.036, 0, 0.036]) blob(along(0.052, side), 0.026, 0.022, cream, a);
    blob(along(0.012), 0.052, 0.052, cream, a);
  }

  function character(sc) {
    const j = sc.joints, p = sc.pose, f = p.facing;
    hose(j.shoulderL, j.elbowL, j.handL, 0.042); glove(j.elbowL, j.handL);
    for (const [hip, knee, foot] of [[j.hipL, j.kneeL, j.footL], [j.hipR, j.kneeR, j.footR]]) {
      hose(hip, knee, foot, 0.048);
      blob([foot[0] + f * 0.045, foot[1] - 0.04], 0.105, 0.052, ink, 0, 0);
      blob([foot[0] + f * 0.075, foot[1] - 0.062], 0.032, 0.012, cream, 0, 0);
    }
    // A pear-shaped body: round shorts under a narrow chest.
    const waist = segment(j.hip, j.chest, 0.25);
    hose(waist, segment(j.hip, j.chest, 0.6), j.chest, 0.13, ink);
    blob(waist, 0.115, 0.105, ink, 0, 0);
    // A pale belt and a neckerchief break up the black.
    blob([waist[0], waist[1] - 0.055], 0.095, 0.016, cream, 0, 0);
    const [nx, ny] = map(segment(j.hip, j.chest, 1.02)), k = ST.s;
    ctx.fillStyle = grey; ctx.beginPath(); ctx.moveTo(nx - k * 0.075, ny); ctx.lineTo(nx + k * 0.075, ny); ctx.lineTo(nx + f * k * 0.02, ny + k * 0.085); ctx.closePath(); ctx.fill();
    const h = j.head, r = rig.BONES.head;
    blob(h, r * 1.06, r, cream, 0, 0.018);
    // A flat cap, tipped forward with the walk.
    const crown = [h[0] - f * r * 0.08, h[1] - r * 0.92];
    blob(crown, r * 0.78, r * 0.3, ink, f * -0.12, 0);
    blob([h[0] + f * r * 0.62, h[1] - r * 0.74], r * 0.4, r * 0.1, ink, f * 0.12, 0);
    for (const shape of sc.parts) {
      if (shape.g !== "face") continue;
      if (isEye(shape)) {
        // Tall "pie" eyes: a black oval with a wedge cut out towards the light.
        const rx = shape.rx * 1.5, ry = shape.ry * 1.7;
        blob(shape.p, rx, ry, ink, 0, 0);
        const [x, y] = map(shape.p);
        ctx.fillStyle = cream; ctx.beginPath(); ctx.moveTo(x, y);
        ctx.ellipse(x, y, rx * s * 1.04, ry * s * 1.04, 0, -1.15, -0.45); ctx.closePath(); ctx.fill();
      } else stg.paint(ctx, shape, map, s, ink);
    }
    blob([h[0] + f * r * 0.16 + p.look * r * 0.1, h[1] + p.head * r * 0.25 + r * 0.17], r * 0.17, r * 0.12, ink, 0, 0);
    hose(j.shoulderR, j.elbowR, j.handR, 0.042); glove(j.elbowR, j.handR);
  }

  const painted = (parts) => { for (const group of stg.groups(parts)) {
    for (const x of group.shapes) if (x.o !== false) stg.paint(ctx, x, map, s, ink, { grow: 0.013 });
    for (const x of group.shapes) stg.paint(ctx, x, map, s, x.c === "goal" || x.g === "bubble" ? cream : mono[x.c]);
  } };

  return (t) => {
    const sc = env.stageAt(t);
    env.scenery(env.camera(t), {
      skyTop: "#a9a294", sky: "#ded7c4", cloud: "rgba(247,242,229,0.92)", far: "#b6afa0",
      near: "#8f897c", window: cream, ground: "#6d675d", edge: ink,
    });
    env.shadowUnder(sc, "rgba(15,10,8,0.35)");
    const { behind, front } = aroundFigure(sc.parts);
    painted(behind);
    // The whole body bounces to a steady two-beats-a-second rhythm.
    const bounce = Math.sin(sc.time * Math.PI * 4) * 0.028;
    const [fx, fy] = map([sc.joints.hip[0], 0]);
    ctx.save(); ctx.translate(fx, fy); ctx.scale(1 + bounce, 1 - bounce); ctx.translate(-fx, -fy);
    character(sc);
    ctx.restore();
    painted(front);
    const [hx, hy] = map(sc.joints.head);
    stg.darken(ctx, hx, hy, s, sc.darkness, "#000000");
    env.captionCard(sc, { fill: cream, ink: "#1a1512", border: ink });
    const r = vg.rng(env.seed * 131 + Math.floor(sc.time * P.cadence));
    ctx.fillStyle = "rgba(20,14,10,0.4)";
    for (let i = 0; i < Math.round(12 * P.texture); i++) {
      ctx.beginPath(); ctx.arc(r() * env.W, r() * env.H, (0.001 + r() * 0.003) * unit, 0, Math.PI * 2); ctx.fill();
    }
    vg.grain(ctx, sc.time, 0.08 * P.texture);   // heavier grain triples the file size
    vg.vignette(ctx, 0.45);
  };
}

// ---- anime-style cel shading -------------------------------------------------------------------------------
export function animeCel(env) {
  const { ctx, W, H, unit, ST, map, colours, P, seed } = env;
  const s = ST.s, line = "#2a2140";

  function figure(parts) {
    for (const group of stg.groups(parts)) {
      for (const x of group.shapes) if (x.o !== false && x.g !== "face") stg.paint(ctx, x, map, s, line, { grow: 0.0075 });
      for (const x of group.shapes) {
        if (x.g === "face") continue;
        stg.paint(ctx, x, map, s, colours[x.c]);
        if (x.t === "line" || x.g === "fx") continue;
        const path = stg.pathOf(x, map, s);
        const away = (dx, dy, colour) => {   // a hard crescent on one side of the shape
          ctx.save(); ctx.clip(path);
          ctx.translate(dx * s, dy * s);
          const rest = new Path2D(); rest.rect(-W, -H, W * 3, H * 3); rest.addPath(path);
          ctx.fillStyle = colour; ctx.fill(rest, "evenodd");
          ctx.restore();
        };
        away(-0.045, -0.032, "rgba(58,24,110,0.24)");
        if (x.g === "body") away(0.01, 0.01, "rgba(255,250,225,0.34)");
      }
    }
  }

  function face(sc) {
    const r = rig.BONES.head;
    const eyes = sc.parts.filter(isEye);
    for (const e of eyes) {
      const [x, y] = map(e.p), rx = r * 0.155 * s, ry = r * 0.25 * s;
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(x, y, rx * 1.2, ry, 0, 0, Math.PI * 2); ctx.fill();
      const iris = ctx.createLinearGradient(x, y - ry, x, y + ry);
      iris.addColorStop(0, line); iris.addColorStop(0.55, vg.mix(colours.accent, line, 0.4)); iris.addColorStop(1, vg.mix(colours.accent, "#ffffff", 0.45));
      ctx.fillStyle = iris; ctx.beginPath(); ctx.ellipse(x, y + ry * 0.06, rx, ry * 0.92, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(x - rx * 0.32, y - ry * 0.38, rx * 0.36, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + rx * 0.35, y + ry * 0.34, rx * 0.17, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = line; ctx.lineWidth = r * 0.07 * s; ctx.lineCap = "round";
      ctx.beginPath(); ctx.ellipse(x, y, rx * 1.2, ry, 0, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    }
    for (const x of sc.parts) if (x.g === "face" && !isEye(x)) stg.paint(ctx, x, map, s, line);
    const h = sc.joints.head;
    ctx.fillStyle = "rgba(244,88,120,0.34)";
    for (const side of [-1, 1]) {
      const [x, y] = map([h[0] + sc.pose.facing * r * 0.12 + side * r * 0.56, h[1] + sc.pose.head * r * 0.25 + r * 0.24]);
      ctx.beginPath(); ctx.ellipse(x, y, r * 0.15 * s, r * 0.075 * s, 0, 0, Math.PI * 2); ctx.fill();
    }
    // A band of light across the hair.
    const [x, y] = map(h);
    ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = r * 0.09 * s; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(x, y, r * 0.78 * s, Math.PI * 1.2, Math.PI * 1.46); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r * 0.78 * s, Math.PI * 1.54, Math.PI * 1.6); ctx.stroke();
  }

  function sparkle(x, y, size) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2, d = i % 2 ? size * 0.22 : size;
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath(); ctx.fill();
  }

  // Lines rushing towards the character on the shock and on the leap.
  function speedLines(sc, x, y) {
    const { name, u } = sc.segment;
    const burst = name === "conflict" && u > 0.08 && u < 0.3 ? 1 : name === "payoff" && u > 0.38 && u < 0.58 ? 1 : 0;
    if (!burst) return;
    const r = vg.rng(seed * 17 + Math.floor(sc.time * 12)), far = Math.hypot(W, H);
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI * 2, from = ST.s * (0.85 + r() * 0.5), wide = 0.004 + r() * 0.01;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * from, y + Math.sin(a) * from);
      ctx.lineTo(x + Math.cos(a - wide) * far, y + Math.sin(a - wide) * far);
      ctx.lineTo(x + Math.cos(a + wide) * far, y + Math.sin(a + wide) * far);
      ctx.fill();
    }
  }

  const sky = vg.mix(colours.bg, "#1d4fb0", 0.55);
  return (t) => {
    const sc = env.stageAt(t), cam = env.camera(t);
    const [zx, zy] = map([0, 0]);
    ctx.save();
    ctx.translate(zx, zy); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-zx, -zy);
    env.scenery(cam, {
      skyTop: sky, sky: vg.mix(colours.bg, "#fff1d6", 0.6), cloud: "#ffffff",
      far: vg.mix(colours.ground, colours.bg, 0.6), near: vg.mix(colours.ground, "#4b3b8f", 0.3),
      window: "#ffe9a8", ground: colours.ground, edge: vg.mix(colours.ground, "#10204a", 0.4),
    });
    const [hx, hy] = map(sc.joints.head);
    speedLines(sc, hx, hy);
    env.shadowUnder(sc, "rgba(40,20,90,0.28)");
    const { behind, figure: body, front } = aroundFigure(sc.parts);
    figure(behind); figure(body); face(sc);
    // The near arm passes in front of the face.
    figure(body.filter((x) => x.id && /^(armR|handR)/.test(x.id)));
    figure(front);
    ctx.restore();
    const { state, segment: seg } = sc;
    if (state.spark > 0 || (state.held >= 1 && (seg.name === "payoff" || seg.name === "end"))) {
      const r = vg.rng(seed + 41);
      for (let i = 0; i < 9; i++) {
        const a = r() * Math.PI * 2, d = ST.s * (0.45 + r() * 0.45), phase = (r() + sc.time * 0.7) % 1;
        ctx.fillStyle = i % 3 ? "#ffffff" : "#ffe566";
        sparkle(hx + Math.cos(a) * d, hy - ST.s * 0.25 + Math.sin(a) * d * 0.8, unit * 0.022 * Math.sin(phase * Math.PI));
      }
    }
    stg.darken(ctx, hx, hy, ST.s, sc.darkness, "#0b0730");
    env.captionCard(sc, { fill: "rgba(24,18,52,0.86)", ink: "#ffffff", border: "#ffffff" });
    vg.grain(ctx, sc.time, 0.05 * P.texture);
    vg.vignette(ctx, 0.18);
  };
}

// ---- flat vector cartoon ---------------------------------------------------------------------------------------
export function flatVector(env) {
  const { ctx, W, H, unit, ST, map, colours, P, seed, L } = env;
  const s = ST.s;
  const r = vg.rng(seed + 59);
  const peaks = Array.from({ length: 6 }, (_, i) => ({ x: i * 0.9 - 2.3 + r() * 0.3, h: 0.45 + r() * 0.45, w: 0.55 + r() * 0.3 }));
  const trees = Array.from({ length: 8 }, (_, i) => ({ x: i * 0.62 - 2.2 + r() * 0.24, h: 0.24 + r() * 0.2, round: r() > 0.5 }));
  const poly = (pts, colour) => { ctx.fillStyle = colour; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill(); };

  function set(cam) {
    const sky = vg.mix(colours.bg, "#ffffff", 0.3);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    const at = (x, y, depth) => map([x + (0.5 - cam.pan) * depth, y]);
    const [sunX, sunY] = at(L.shape === "portrait" ? 0.55 : 0.95, -1.1, 0.1);
    ctx.fillStyle = vg.mix("#ffd166", sky, 0.2); ctx.beginPath(); ctx.arc(sunX, sunY, s * 0.2, 0, Math.PI * 2); ctx.fill();
    for (const p of peaks) {
      const [x, y] = at(p.x, 0, 0.3), w = p.w * s, h = p.h * s, light = vg.mix(colours.ground, sky, 0.58);
      poly([[x - w, y], [x, y - h], [x, y]], light);
      poly([[x, y], [x, y - h], [x + w, y]], vg.mix(light, "#25305c", 0.14));
    }
    for (const t of trees) {
      const [x, y] = at(t.x, 0, 0.65), h = t.h * s, green = vg.mix(colours.ground, colours.bg, 0.15), shade = vg.mix(green, "#0f2f3a", 0.22);
      ctx.fillStyle = shade; ctx.fillRect(x - h * 0.05, y - h * 0.4, h * 0.1, h * 0.4);
      if (t.round) {
        ctx.fillStyle = green; ctx.beginPath(); ctx.arc(x, y - h * 0.7, h * 0.38, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = shade; ctx.beginPath(); ctx.arc(x, y - h * 0.7, h * 0.38, -Math.PI / 2, Math.PI / 2); ctx.fill();
      } else {
        poly([[x - h * 0.34, y - h * 0.3], [x, y - h * 1.15], [x, y - h * 0.3]], green);
        poly([[x, y - h * 0.3], [x, y - h * 1.15], [x + h * 0.34, y - h * 0.3]], shade);
      }
    }
    ctx.fillStyle = colours.ground; ctx.fillRect(0, ST.ground, W, H - ST.ground);
    ctx.fillStyle = vg.mix(colours.ground, "#ffffff", 0.18); ctx.fillRect(0, ST.ground, W, unit * 0.012);
  }

  // Flat colour with the side away from the light one step darker.
  function figure(parts) {
    for (const x of parts) {
      stg.paint(ctx, x, map, s, colours[x.c]);
      if (x.t === "line" || x.g === "face" || x.g === "fx" || x.g === "bubble") continue;
      const path = stg.pathOf(x, map, s);
      const mid = x.p ? x.p[0] : x.a ? (x.a[0] + x.b[0]) / 2 : x.pts.reduce((sum, p) => sum + p[0], 0) / x.pts.length;
      ctx.save(); ctx.clip(path);
      ctx.fillStyle = "rgba(24,20,70,0.16)"; ctx.fillRect(map([mid, 0])[0], -H, W * 2, H * 3);
      ctx.restore();
    }
  }

  return (t) => {
    const sc = env.stageAt(t);
    set(env.camera(t));
    // A long flat shadow laid across the ground from the character's feet.
    const [fx, fy] = map([sc.joints.hip[0], 0]);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, ST.ground, W, H - ST.ground); ctx.clip();
    ctx.translate(fx, fy); ctx.transform(1, 0, -0.85, -0.34, 0, 0); ctx.translate(-fx, -fy);
    for (const x of sc.parts) if (x.g === "body") stg.paint(ctx, x, map, s, vg.mix(colours.ground, "#152447", 0.35));
    ctx.restore();
    figure(sc.parts);
    const [hx, hy] = map(sc.joints.head);
    stg.darken(ctx, hx, hy, s, sc.darkness, "#101a3c");
    env.captionCard(sc, { fill: colours.ink, ink: vg.readable(colours.ink, ["#ffffff", "#141018"]), border: colours.ink });
    vg.grain(ctx, sc.time, 0.04 * P.texture);
  };
}

// ---- single-weight line art ------------------------------------------------------------------------------------------
export function lineArt(env) {
  const { ctx, W, H, unit, ST, map, colours, P } = env;
  const s = ST.s, paper = colours.bg, ink = vg.readable(paper, [colours.ink, "#141018"]);
  const pen = Math.max(2, unit * 0.0042);
  const wash = { shirt: colours.shirt, shirtShade: colours.shirt, goal: colours.accent, love: colours.accent, water: colours.accent };

  function trace(points, colour = ink, width = pen) {
    ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); points.forEach((p, i) => { const [x, y] = map(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke();
  }

  function figure(parts) {
    const edge = pen / s;
    for (const group of stg.groups(parts)) {
      // Grow every shape of a limb in ink, then fill in paper: one contour per limb.
      for (const x of group.shapes) if (x.t !== "line" && x.g !== "face" && x.g !== "fx") {
        stg.paint(ctx, x, map, s, ink, { grow: edge });
        if (x.t === "poly") { ctx.strokeStyle = ink; ctx.lineWidth = pen * 2; ctx.lineJoin = "round"; ctx.stroke(stg.pathOf(x, map, s)); }
      }
      for (const x of group.shapes) {
        if (x.t === "line") stg.paint(ctx, { ...x, w: Math.max(edge, x.w * 0.5) }, map, s, wash[x.c] || ink);
        else stg.paint(ctx, x, map, s, x.g === "face" ? ink : x.g === "fx" ? wash[x.c] || colours.accent : wash[x.c] || paper);
      }
    }
  }

  return (t) => {
    const sc = env.stageAt(t), cam = env.camera(t);
    ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);
    // The set is a few continuous strokes behind the character.
    const faint = vg.rgba(ink, 0.32), shift = (0.5 - cam.pan) * 0.35;
    const hills = [];
    for (let i = 0; i <= 120; i++) {
      const x = -2.6 + (i / 120) * 5.2;
      hills.push([x + shift, -0.34 - 0.13 * Math.sin(x * 2.1) - 0.07 * Math.sin(x * 4.7 + 1)]);
    }
    trace(hills, faint, pen * 0.7);
    for (const x of [-1.05, 0.92]) {
      const at = x + shift * 1.6;
      trace([[at - 0.13, 0], [at - 0.13, -0.22], [at, -0.33], [at + 0.13, -0.22], [at + 0.13, 0]], faint, pen * 0.7);
      trace([[at - 0.03, 0], [at - 0.03, -0.09], [at + 0.04, -0.09], [at + 0.04, 0]], faint, pen * 0.7);
    }
    trace([[-3, 0.012], [3, 0.012]]);
    figure(sc.parts);
    const [hx, hy] = map(sc.joints.head);
    stg.darken(ctx, hx, hy, s, sc.darkness, "#15161d");
    env.captionCard(sc, { fill: paper, ink, border: paper, underline: colours.accent });
    vg.grain(ctx, sc.time, 0.07 * P.texture);
  };
}
