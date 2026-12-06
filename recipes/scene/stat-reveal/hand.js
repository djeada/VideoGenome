// Stat reveal, board look: the same beats drawn by hand on a whiteboard, chalkboard
// or notebook page. Each number counts up in single-line hand lettering and lands
// on its exact value, units are written on with the pen, a loose loop circles the
// number, a hatched box fills only when the number is a share of a stated whole,
// the label is written underneath, and a felt eraser wipes the board for the next
// number. The recap writes every number again with its label.
//
// Timing comes from the caller's plan (the same beats and sound cues as the
// typeset looks). Strings fully drawn in a frame are published in window.vgText.

import * as vg from "../../_lib/vg-scene/vg-scene.js";
import * as sk from "../../_lib/vg-draw/strokes.js";
import * as bd from "../../_lib/vg-draw/board.js";

export function boardScene({ ctx, P, W, H, unit, seed, stats, T, title: titleText, source: sourceText, fmt }) {
  const look = P.surface, N = stats.length;
  const [BOARD, INK_IN, A, B] = P.palette;
  const INK = vg.readable(BOARD, [INK_IN, "#10131a", "#ffffff"]);
  const MUTED = vg.readable(BOARD, [B, INK]);
  const { jitter, weight, slant } = bd.hand(look, unit);
  const portrait = H > W * 1.2, landscape = W > H * 1.2;
  const M = unit * 0.07;
  const zone = portrait ? { top: H * 0.12, titleH: H * 0.085, from: H * 0.235, to: H * 0.69, src: H * 0.725, srcH: H * 0.05 }
    : landscape ? { top: H * 0.065, titleH: H * 0.13, from: H * 0.25, to: H * 0.855, src: H * 0.885, srcH: H * 0.075 }
      : { top: H * 0.055, titleH: H * 0.11, from: H * 0.205, to: H * 0.845, src: H * 0.88, srcH: H * 0.075 };
  const heroH = zone.to - zone.from;

  // ---- type -----------------------------------------------------------------------------------
  const title = titleText && sk.fitHand(titleText, { maxSize: unit * 0.075, minSize: unit * 0.036, maxWidth: W - M * 2.4, maxLines: 2, maxHeight: zone.titleH, label: "title" });
  const source = sourceText && sk.fitHand(sourceText, { maxSize: unit * 0.024, minSize: unit * 0.0165, maxWidth: W - M * 2, maxLines: 2, maxHeight: zone.srcH, label: "source" });
  const subOf = (s) => s * 0.5;
  const blockW = (stat, s, core = stat.core) => {
    const gap = s * 0.12;
    const pre = stat.prefix ? sk.measure(stat.prefix, subOf(s)) + gap : 0;
    const suf = stat.suffix ? sk.measure(stat.suffix, subOf(s)) + gap : 0;
    return { pre, core: sk.measure(core, s), suf, w: pre + sk.measure(core, s) + suf, gap };
  };
  const common = (texts, opts) => {
    const size = Math.min(...texts.map((t) => sk.fitHand(t, opts).size));
    return texts.map((t) => sk.fitHand(t, { ...opts, maxSize: size }));
  };
  const shares = stats.some((s) => s.share !== null) && P.meter !== "none";
  const labels = common(stats.map((s) => s.label), { maxSize: unit * 0.052, minSize: unit * 0.024, maxWidth: W - M * 2.2, maxLines: 3, maxHeight: heroH * 0.34, label: "label" });
  const labelH = Math.max(...labels.map((l) => l.height));
  const meterH = shares ? unit * 0.045 : 0;
  // One number size for every beat: the largest that fits the width and what the label leaves.
  const room = heroH - labelH - (shares ? meterH + unit * 0.05 : 0) - unit * 0.09;
  let S = Math.min(unit * (portrait ? 0.3 : landscape ? 0.2 : 0.24), room / 1.6);
  for (const stat of stats) while (blockW(stat, S).w > W - M * 2.6 && S > unit * 0.06) S -= 1;
  stats.forEach((stat, i) => { if (blockW(stat, S).w > W - M * 2.6) throw new Error(`stat-reveal: value ${i + 1} "${stat.prefix}${stat.core}${stat.suffix}" does not fit; use a shorter unit or a scale suffix (M, bn)`); });
  if (S < unit * 0.06) throw new Error("stat-reveal: the labels leave no room for the numbers; shorten them");
  const groupH = S * 1.55 + (shares ? meterH + unit * 0.05 : 0) + unit * 0.06 + labelH;
  const numTop = zone.from + (heroH - groupH) / 2 + S * 0.25;
  const meterTop = numTop + S * 1.4;
  const labelTop = (shares ? meterTop + meterH + unit * 0.05 : numTop + S * 1.3) + unit * 0.06;

  // Recap: rows (numbers left, labels right) in wide frames; number over label elsewhere.
  let recap = null;
  if (T.R) {
    const rowH = heroH / N, side = landscape;
    const numW = side ? (W - M * 2) * 0.42 : W - M * 2.4;
    // Stacked rows: the label is fitted first and the number takes what is left (descenders included).
    const lab = common(stats.map((x) => x.label), { maxSize: unit * (side ? 0.044 : 0.04), minSize: unit * 0.02,
      maxWidth: side ? W - M * 2 - numW - unit * 0.04 : W - M * 2.4, maxLines: side ? 3 : 2,
      maxHeight: side ? rowH * 0.8 : rowH * 0.38, label: "label" });
    const labH = Math.max(...lab.map((l) => l.height));
    let s = Math.min(unit * 0.12, side ? rowH * 0.5 : (rowH * 0.84 - labH - lab[0].size * 0.4) / 1.4);
    for (const stat of stats) while (blockW(stat, s).w > numW && s > unit * 0.03) s -= 1;
    if (s < unit * 0.03) throw new Error("stat-reveal: the recap has no room for the numbers; shorten the labels");
    recap = { rowH, side, numW, s, lab };
  }

  // ---- strokes --------------------------------------------------------------------------------
  const jittered = (strokes, n) => sk.handJitter(strokes, jitter, seed + n);
  const write = (text, size, x, y, align, n) => jittered(sk.letter({ lines: [text], size }, x, y, { align, slant }), n);
  const textStrokes = (block, x, y, align, n) => jittered(sk.letter(block, x, y, { align, slant }), n);
  const heroX = (stat) => W / 2 - blockW(stat, S).w / 2;
  const subTop = (s) => s - subOf(s);   // units sit on the baseline

  const parts = stats.map((stat, k) => {
    const b = blockW(stat, S), x = heroX(stat);
    const coreRight = x + b.pre + b.core;
    const meter = stat.share !== null && P.meter !== "none"
      ? { x: W / 2 - Math.min(W - M * 2.6, Math.max(b.w, unit * 0.5)) / 2, y: meterTop, w: Math.min(W - M * 2.6, Math.max(b.w, unit * 0.5)), h: meterH } : null;
    return {
      coreRight,
      pre: stat.prefix && write(stat.prefix, subOf(S), x, numTop + subTop(S), "left", k * 50 + 1),
      suf: stat.suffix && write(stat.suffix, subOf(S), coreRight + b.gap, numTop + subTop(S), "left", k * 50 + 2),
      loop: sk.handJitter(sk.loop(W / 2, numTop + S * 0.5, Math.min(b.w / 2 + S * 0.36, W / 2 - M * 0.6), S * 0.8, seed + k * 7, 0.3), jitter, seed + k * 50 + 3),
      meter, box: meter && jittered(sk.box(meter.x, meter.y, meter.w, meter.h, seed + k), k * 50 + 4),
      label: textStrokes(labels[k], W / 2, meter ? labelTop : numTop + S * 1.3 + unit * 0.06, "center", k * 50 + 5),
    };
  });
  const titleStrokes = title && textStrokes(title, W / 2, zone.top + (zone.titleH - title.height) / 2, "center", 900);
  const underY = title && zone.top + (zone.titleH + title.height) / 2 + title.size * 0.42;
  const underline = title && jittered([[[W / 2 - title.width * 0.46, underY], [W / 2 + title.width * 0.47, underY - unit * 0.004]]], 901);
  const sourceStrokes = source && textStrokes(source, W / 2, zone.src, "center", 902);
  const recapParts = recap && stats.map((stat, k) => {
    const top = zone.from + k * recap.rowH, b = blockW(stat, recap.s), L = recap.lab[k];
    const block = recap.side ? recap.s * 1.0 : recap.s * 1.4 + L.height + L.size * 0.4;
    const y = top + (recap.rowH - (recap.side ? recap.s : block)) / 2;
    const x = recap.side ? M + recap.numW - b.w : W / 2 - b.w / 2;
    const strokes = [
      ...(stat.prefix ? write(stat.prefix, subOf(recap.s), x, y + subTop(recap.s), "left", 600 + k) : []),
      ...write(stat.core, recap.s, x + b.pre, y, "left", 610 + k),
      ...(stat.suffix ? write(stat.suffix, subOf(recap.s), x + b.pre + b.core + b.gap, y + subTop(recap.s), "left", 620 + k) : []),
    ];
    const label = recap.side
      ? textStrokes(L, M + recap.numW + unit * 0.05, top + (recap.rowH - L.height) / 2, "left", 630 + k)
      : textStrokes(L, W / 2, y + recap.s * 1.4, "center", 630 + k);
    const rule = k > 0 && jittered([[[M * 1.2, top], [W - M * 1.2, top + unit * 0.003]]], 640 + k);
    return { strokes, label, rule, text: `${stat.prefix}${stat.core}${stat.suffix}` };
  });

  // ---- layers -------------------------------------------------------------------------------------
  const boardImage = bd.surface(look, { W, H, unit, seed, board: BOARD, ink: INK, accent: A });
  const layer = document.createElement("canvas");
  layer.width = W; layer.height = H;
  const pen = layer.getContext("2d");
  const speckle = bd.speckle(pen, look, seed);
  const line = unit * 0.0062 * weight;
  const widthFor = (size, heft = 0.12) => Math.max(2, size * heft) * weight;

  function hatch(g, m, share) {   // diagonal hatching up to the share, inside the box
    if (share <= 0) return;
    g.save(); g.beginPath(); g.rect(m.x, m.y, m.w * share, m.h); g.clip();
    g.strokeStyle = A; g.lineWidth = line * 0.8; g.lineCap = "round";
    const step = unit * 0.016;
    for (let x = m.x - m.h; x < m.x + m.w * share + step; x += step) { g.beginPath(); g.moveTo(x, m.y + m.h); g.lineTo(x + m.h, m.y); g.stroke(); }
    g.restore();
  }

  function eraser(x, top, bottom) {
    const h = Math.min(unit * 0.17, bottom - top), w = unit * 0.075, y = (top + bottom) / 2 - h / 2 + Math.sin(x * 0.02) * unit * 0.01;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.3)"; ctx.shadowBlur = unit * 0.012; ctx.shadowOffsetX = unit * 0.006; ctx.shadowOffsetY = unit * 0.01;
    ctx.fillStyle = look === "chalkboard" ? "#6b4a2b" : "#2e3a4a"; ctx.fillRect(x - w * 0.2, y, w, h);
    ctx.shadowColor = "transparent";
    ctx.fillStyle = look === "chalkboard" ? "#d8d2c2" : "#c9c6bd"; ctx.fillRect(x - w * 0.2 - unit * 0.012, y, unit * 0.014, h);
    ctx.restore();
  }

  return (t) => {
    const shown = [];
    let tip = null, tipColour = INK;
    const draw = (strokes, k, colour, width) => {
      if (!strokes) return;
      const at = sk.reveal(pen, strokes, k, { colour, width });
      if (at) { tip = at; tipColour = colour; }
    };
    ctx.drawImage(boardImage, 0, 0);
    pen.clearRect(0, 0, W, H);

    // Title and source stay on the board throughout.
    if (titleStrokes) {
      draw(titleStrokes, 0.22 + 0.78 * vg.clamp(t / Math.max(0.5, T.I * 0.85 + 0.3)), INK, widthFor(title.size, 0.13));
      draw(underline, (t - T.I * 0.8 - 0.25) / 0.35, B, unit * 0.007 * weight);
      if (t > T.I + 0.6) shown.push(titleText);
    }
    if (sourceStrokes) { draw(sourceStrokes, (t - T.I * 0.6 - 0.4) / 0.8, MUTED, widthFor(source.size, 0.1)); if (t > T.I + 1.3) shown.push(sourceText); }

    // Heroes: everything left of the eraser is wiped.
    let wipe = null;
    stats.forEach((stat, k) => {
      const s = T.start(k), last = k === N - 1;
      const exitAt = last ? (T.R ? T.recapAt - 0.45 : Infinity) : s + T.b - 0.4;
      if (t < s || t > exitAt + 0.5) return;
      const part = parts[k], e = vg.clamp((t - s - 0.1) / T.c);
      const out = vg.tween(t, exitAt, 0.45, vg.ease.inOutCubic);
      if (out > 0) wipe = { x: -unit * 0.1 + (W + unit * 0.2) * out };
      pen.save();
      if (wipe) { pen.beginPath(); pen.rect(wipe.x, 0, W, H); pen.clip(); }
      if (t >= s + 0.1) {   // the count: whole digits, right edge fixed, exact value on landing
        const text = e >= 1 ? stat.core : fmt(sk.countTo(stat.value, e, stat.dec), stat.dec);
        const strokes = write(text, S, part.coreRight, numTop, "right", k * 50 + 9);
        sk.reveal(pen, strokes, 1, { colour: INK, width: widthFor(S, 0.085) });
        if (e >= 1 && !wipe) shown.push(stat.core);
      }
      draw(part.pre, (t - s - 0.1) / 0.35, INK, widthFor(subOf(S), 0.11));
      draw(part.suf, (t - s - 0.2) / 0.35, INK, widthFor(subOf(S), 0.11));
      draw(part.loop, (t - T.land(k) - 0.05) / 0.45, A, line * 1.1);
      if (part.box) { draw(part.box, (t - s - 0.15) / 0.4, INK, line * 0.8); hatch(pen, part.meter, stat.share * vg.ease.outCubic(e)); }
      const labelDur = Math.min(1.2, T.b * 0.32);
      draw(part.label, (t - s - 0.35) / labelDur, INK, widthFor(labels[k].size, 0.11));
      if (t > s + 0.35 + labelDur && !wipe) shown.push(stat.label);
      pen.restore();
    });

    if (recapParts) recapParts.forEach((r, k) => {
      const at = T.recapAt + k * 0.32;
      if (r.rule) draw(r.rule, (t - at + 0.1) / 0.3, MUTED, line * 0.6);
      draw(r.strokes, (t - at) / 0.5, INK, widthFor(recap.s, 0.1));
      draw(r.label, (t - at - 0.35) / 0.7, INK, widthFor(recap.lab[k].size, 0.11));
      if (t > at + 1.05) shown.push(r.text, stats[k].label);
    });

    if (speckle) {
      pen.save(); pen.globalCompositeOperation = "destination-out"; pen.globalAlpha = 0.55;
      pen.fillStyle = speckle; pen.fillRect(0, 0, W, H); pen.restore();
    }
    ctx.save();
    if (look === "blueprint") { ctx.shadowColor = vg.rgba(INK, 0.55); ctx.shadowBlur = unit * 0.006; }
    ctx.drawImage(layer, 0, 0);
    ctx.restore();
    if (wipe && wipe.x < W) eraser(wipe.x, zone.from, zone.to);
    else if (P.pen) bd.pen(ctx, tip, tipColour, look, unit);
    window.vgText = shown;
  };
}
