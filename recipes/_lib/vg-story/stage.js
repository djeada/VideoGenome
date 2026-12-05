// vg-story/stage: where the stage and the copy go in each frame shape, and how
// vector renderers paint the rig's shapes (MIT).

import * as vg from "../vg-scene/vg-scene.js";

// The stage maps character-height units to pixels; copy sits above it. A phone
// frame keeps copy and acting out of the platform UI bands (top 12%, bottom 22%).
export function layout(W, H) {
  const unit = Math.min(W, H);
  if (H > W * 1.2) {
    return { shape: "portrait", unit, stage: { cx: W / 2, ground: H * 0.745, s: Math.min(W * 0.56, H * 0.32) },
      text: { x: W * 0.07, y: H * 0.125, w: W * 0.86, h: H * 0.175, titleH: H * 0.27 } };
  }
  if (W > H * 1.2) {
    return { shape: "landscape", unit, stage: { cx: W / 2, ground: H * 0.9, s: H * 0.46 },
      text: { x: W * 0.07, y: H * 0.035, w: W * 0.86, h: H * 0.185, titleH: H * 0.3 } };
  }
  return { shape: "square", unit, stage: { cx: W / 2, ground: H * 0.89, s: H * 0.43 },
    text: { x: W * 0.05, y: H * 0.035, w: W * 0.9, h: H * 0.225, titleH: H * 0.31 } };
}

export const toScreen = (stage) => (p) => [stage.cx + p[0] * stage.s, stage.ground + p[1] * stage.s];

// Shared type sizes: every caption takes the size the longest one needs.
export function fitCopy(ctx, box, unit, { title, captions, signoff }, { family = vg.FONT, weight = 700, titleWeight = 850 } = {}) {
  const common = { maxWidth: box.w, family, leading: 1.14 };
  const capOne = (text, maxSize) => vg.fit(ctx, text, { ...common, maxSize, minSize: unit * 0.036, weight, maxLines: 3, maxHeight: box.h, label: "caption" });
  const size = Math.min(...captions.map((text) => capOne(text, unit * 0.056).size));
  return {
    title: vg.fit(ctx, title, { ...common, maxSize: unit * 0.1, minSize: unit * 0.052, weight: titleWeight, maxLines: 3, maxHeight: box.titleH, leading: 1.06, label: "title" }),
    captions: captions.map((text) => capOne(text, size)),
    signoff: signoff ? vg.fit(ctx, signoff, { ...common, maxSize: unit * 0.065, minSize: unit * 0.04, weight: titleWeight, maxLines: 2, maxHeight: box.h, label: "sign-off" }) : null,
  };
}

// The copy block on screen during a segment, with its entrance progress.
export function copyFor(segment, blocks) {
  if (segment.name === "title") return { block: blocks.title, enter: 1, kind: "title" };   // legible on frame 0
  const block = segment.name === "end" ? blocks.signoff : blocks.captions[segment.index];
  if (!block) return null;
  return { block, enter: vg.ease.outBack(vg.clamp((segment.local - 0.08) / 0.34)), kind: segment.name === "end" ? "signoff" : "caption" };
}

// A Path2D for a rig shape, grown by `grow` units (for outlines and shadows).
export function pathOf(shape, map, s, grow = 0) {
  const path = new Path2D();
  if (shape.t === "circ") {
    const [x, y] = map(shape.p);
    path.arc(x, y, Math.max(0, shape.r + grow) * s, 0, Math.PI * 2);
  } else if (shape.t === "ell") {
    const [x, y] = map(shape.p);
    path.ellipse(x, y, Math.max(0, shape.rx + grow) * s, Math.max(0, shape.ry + grow) * s, shape.rot || 0, 0, Math.PI * 2);
  } else if (shape.t === "cap") {
    const [ax, ay] = map(shape.a), [bx, by] = map(shape.b), r = Math.max(0, shape.r + grow) * s;
    const angle = Math.atan2(by - ay, bx - ax);
    path.arc(ax, ay, r, angle + Math.PI / 2, angle - Math.PI / 2);
    path.arc(bx, by, r, angle - Math.PI / 2, angle + Math.PI / 2);
    path.closePath();
  } else {
    shape.pts.forEach((p, i) => { const [x, y] = map(p); if (i) path.lineTo(x, y); else path.moveTo(x, y); });
    if (shape.t === "poly") path.closePath();
  }
  return path;
}

// Fill (and optionally outline) one shape. Lines are stroked at their own width.
export function paint(ctx, shape, map, s, colour, { grow = 0 } = {}) {
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (shape.t === "line") {
    ctx.strokeStyle = colour; ctx.lineWidth = Math.max(1, (shape.w + grow * 2) * s);
    ctx.stroke(pathOf(shape, map, s));
    return;
  }
  const path = pathOf(shape, map, s, shape.t === "poly" ? 0 : grow);
  ctx.fillStyle = colour; ctx.fill(path);
  if (shape.t === "poly" && grow > 0) { ctx.strokeStyle = colour; ctx.lineWidth = grow * 2 * s; ctx.stroke(path); }
}

// Consecutive shapes that belong to one limb or object (armR-1, armR-2 share "armR").
export function groups(parts) {
  const out = [];
  for (const shape of parts) {
    const key = shape.id ? String(shape.id).replace(/-(1|2|shoe)$/, "") : null;
    const last = out[out.length - 1];
    if (key && last && last.key === key) last.shapes.push(shape);
    else out.push({ key, shapes: [shape] });
  }
  return out;
}

// A spotlight left in the dark: everything outside a soft circle dims by `amount`.
// `area` is [x, y, w, h] in current coordinates, for a view that shows more than one frame.
export function darken(ctx, x, y, radius, amount, colour = "#02030a", area = null) {
  if (amount <= 0) return;
  const { width, height } = ctx.canvas;
  const g = ctx.createRadialGradient(x, y, radius * 0.35, x, y, radius);
  g.addColorStop(0, vg.rgba(colour, amount * 0.15)); g.addColorStop(1, vg.rgba(colour, amount));
  ctx.fillStyle = g; ctx.fillRect(...(area || [0, 0, width, height]));
}
