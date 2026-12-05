// vg-story/comic: the shared performance told as a motion comic, in colour
// (flat inks and dot screens) or as monochrome screentone (MIT).
//
// Each beat fills one framed panel, large enough to read on a phone; the next
// panel slides over it. The sign-off then shows all three panels as one page.
// Panels read left to right, then top to bottom; on a phone the payoff takes the
// wide panel underneath the first two.

import * as vg from "../vg-scene/vg-scene.js";
import * as stg from "./stage.js";
import * as rig from "./rig.js";

const SLIDE = 0.32;        // seconds a new panel takes to arrive
const GATHER = 0.6;        // seconds for the page to assemble under the sign-off
const STILLS = [0.72, 0.84, 0.88];   // the moment each beat is remembered by on the page

export function comic(env, { mono = false } = {}) {
  const { ctx, W, H, unit, ST, map, colours, L, tl, P, seed } = env;
  const s = ST.s, ink = "#15121a", paper = "#fbf8ef";

  // ---- screens ----------------------------------------------------------------------------------------
  function dots(radius, colour, background = null, step = Math.max(6, Math.round(unit / 110))) {
    const c = document.createElement("canvas");
    c.width = c.height = step * 2;
    const g = c.getContext("2d");
    if (background) { g.fillStyle = background; g.fillRect(0, 0, c.width, c.height); }
    g.fillStyle = colour;
    for (const [x, y] of [[0, 0], [step * 2, 0], [0, step * 2], [step * 2, step * 2], [step, step]]) {
      g.beginPath(); g.arc(x, y, step * radius, 0, Math.PI * 2); g.fill();
    }
    return ctx.createPattern(c, "repeat");
  }
  const tone = {
    light: dots(0.2, ink, paper), mid: dots(0.36, ink, paper), dark: dots(0.54, ink, paper),
    benday: dots(0.3, "rgba(255,255,255,0.55)"), shade: dots(0.3, "rgba(30,10,60,0.42)"),
  };
  // Which screen each colour role takes when there is no colour.
  const screens = {
    shirt: tone.mid, shirtShade: tone.dark, pants: ink, shoe: ink, hair: ink, skin: paper, ink,
    goal: paper, metal: tone.light, leaf: tone.mid, clayPot: tone.dark, love: tone.dark, paper,
    cloud: tone.mid, water: ink, brick: tone.mid, brickShade: tone.dark, tangle: ink,
    accent: tone.light, mouth: ink,
  };
  const palette = mono ? screens : colours;

  function figure(parts) {
    for (const group of stg.groups(parts)) {
      for (const x of group.shapes) if (x.o !== false) stg.paint(ctx, x, map, s, ink, { grow: 0.016 });
      for (const x of group.shapes) {
        stg.paint(ctx, x, map, s, palette[x.c]);
        if (!mono && (x.id === "torso" || x.id === "head")) {   // a dot-screen shadow on one side
          const path = stg.pathOf(x, map, s);
          ctx.save(); ctx.clip(path);
          ctx.translate(-0.075 * s, -0.045 * s);
          const rest = new Path2D(); rest.rect(-W, -H, W * 3, H * 3); rest.addPath(path);
          ctx.fillStyle = tone.shade; ctx.fill(rest, "evenodd");
          ctx.restore();
        }
      }
    }
  }

  function burst(x, y, outer, colour, points = 17) {
    const r = vg.rng(seed + 303);
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = (i / (points * 2)) * Math.PI * 2, d = outer * (i % 2 ? 0.66 : 0.9 + r() * 0.25);
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fillStyle = colour; ctx.fill();
    ctx.lineWidth = unit * 0.006; ctx.lineJoin = "round"; ctx.strokeStyle = ink; ctx.stroke();
  }

  function focusLines(x, y, from) {
    const r = vg.rng(seed + 909), far = Math.hypot(W, H) * 1.5;
    ctx.fillStyle = mono ? ink : "rgba(21,18,26,0.55)";
    for (let i = 0; i < 90; i++) {
      const a = r() * Math.PI * 2, start = from * (1 + r() * 0.5), wide = 0.002 + r() * 0.006;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * start, y + Math.sin(a) * start);
      ctx.lineTo(x + Math.cos(a - wide) * far, y + Math.sin(a - wide) * far);
      ctx.lineTo(x + Math.cos(a + wide) * far, y + Math.sin(a + wide) * far);
      ctx.fill();
    }
  }

  // The stage at one instant, in full-frame coordinates.
  function art(sc, t) {
    if (mono) {
      env.scenery(env.camera(t), {
        skyTop: "#d9d6ce", sky: paper, cloud: paper, far: tone.light, near: tone.mid,
        window: paper, ground: tone.light, edge: ink,
      });
    } else {
      env.scenery(env.camera(t), {
        skyTop: vg.mix(colours.bg, "#1763c8", 0.35), sky: colours.bg, cloud: "#ffffff",
        far: vg.mix(colours.ground, colours.bg, 0.45), near: vg.mix(colours.accent, colours.bg, 0.3),
        window: "#ffe27a", ground: colours.ground, edge: ink,
      });
      ctx.fillStyle = tone.benday; ctx.fillRect(-W, -H, W * 3, ST.ground + H);
    }
    const { name, u } = sc.segment, [hx, hy] = map(sc.joints.head);
    const shock = name === "conflict" && u > 0.08 && u < 0.34;
    const idea = name === "payoff" && sc.state.spark > 0.05;
    const leap = name === "payoff" && u > 0.4 && u < 0.64;
    if (shock || idea) focusLines(hx, hy, s * 0.62);
    if (leap) burst(hx, hy + s * 0.2, s * 0.78, mono ? paper : "#ffe03d");
    if (mono && name === "setup" && u > 0.03 && u < 0.4) {   // speed lines trail the walk
      const r = vg.rng(seed + Math.floor(t * 12));
      ctx.strokeStyle = ink; ctx.lineWidth = unit * 0.0035; ctx.lineCap = "round";
      for (let i = 0; i < 9; i++) {
        const [x, y] = map([sc.joints.hip[0] - 0.24 - r() * 0.2, -0.08 - i * 0.075]);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - s * (0.2 + r() * 0.3), y); ctx.stroke();
      }
    }
    env.shadowUnder(sc, "rgba(20,10,30,0.3)");
    figure(sc.parts);
    stg.darken(ctx, hx, hy, s, sc.darkness, mono ? "#000000" : "#120a30", [-W, -H, W * 3, H * 3]);
  }

  // ---- panels -------------------------------------------------------------------------------------------
  const margin = unit * 0.016;
  const full = { x: margin, y: margin, w: W - margin * 2, h: H - margin * 2 };
  function frame(rect, draw) {
    ctx.save();
    ctx.beginPath(); ctx.rect(rect.x, rect.y, rect.w, rect.h); ctx.clip();
    draw();
    ctx.restore();
    ctx.lineWidth = unit * 0.009; ctx.strokeStyle = ink; ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  }
  // A thumbnail panel: the same stage, framed on the action.
  function thumbnail(rect, sc, t) {
    const source = { x: ST.cx - s * 0.62, y: ST.ground - s * 1.62, w: s * 1.44, h: s * 1.72 };
    const k = Math.min(rect.w / source.w, rect.h / source.h);
    frame(rect, () => {
      ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2); ctx.scale(k, k);
      ctx.translate(-(source.x + source.w / 2), -(source.y + source.h / 2));
      art(sc, t);
    });
  }
  const page = (() => {
    const gap = unit * 0.022;
    const side = unit * 0.045;
    if (L.shape === "portrait") {
      const top = L.text.y + L.text.h + gap, rows = H * 0.84 - top - gap, first = rows * 0.42;
      const half = (W - side * 2 - gap) / 2;
      return [
        { x: side, y: top, w: half, h: first }, { x: side + half + gap, y: top, w: half, h: first },
        { x: side, y: top + first + gap, w: W - side * 2, h: rows - first },
      ];
    }
    const top = L.text.y + L.text.titleH + gap, w = (W - side * 2 - gap * 2) / 3;
    return [0, 1, 2].map((i) => ({ x: side + i * (w + gap), y: top, w, h: H - unit * 0.05 - top }));
  })();
  const remembered = STILLS.map((u, i) => {
    const seg = tl.segments[i + 1];
    return seg.start + seg.len * u;
  });

  function narration(sc) {
    env.captionCard(sc, { fill: mono ? "#ffffff" : "#ffe9a3", ink, border: ink, radius: unit * 0.004 });
  }

  return (t) => {
    const sc = env.stageAt(t), seg = sc.segment;
    ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);
    if (seg.name === "end") {
      const k = vg.ease.inOutCubic(vg.clamp(seg.local / GATHER));
      page.forEach((rect, i) => {
        if (i < 2 && k < 0.55) return;
        // The panel on screen shrinks into the last place on the page.
        const at = i === 2 ? Object.fromEntries(["x", "y", "w", "h"].map((key) => [key, vg.lerp(full[key], rect[key], k)])) : rect;
        thumbnail(at, env.stageAt(remembered[i]), remembered[i]);
      });
      if (k >= 0.55) narration(sc);
    } else {
      const arriving = seg.index !== undefined && seg.local < SLIDE ? 1 - vg.ease.outCubic(vg.clamp(seg.local / SLIDE)) : 0;
      if (arriving > 0) {   // the finished panel stays underneath while the next one slides in
        const before = Math.max(0, seg.start - 1 / P.cadence);
        frame(full, () => art(env.stageAt(before), before));
      }
      ctx.save();
      ctx.translate(arriving * W, 0);
      frame(full, () => art(sc, t));
      narration(sc);
      ctx.restore();
    }
    vg.grain(ctx, sc.time, 0.06 * P.texture);
  };
}
