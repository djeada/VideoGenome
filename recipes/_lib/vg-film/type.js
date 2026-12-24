// vg-film/type: measured type lockups and the ways they arrive (MIT).
//
// `lockup` breaks copy into lines and sizes them to fill a box: justified lockups give
// every line its own size so all lines share one width (a poster), even ones share one
// size. It throws when copy cannot fit at the smallest size. `drawLockup` reveals it.
import { clamp, ease, spring, lerp } from "../vg-scene/vg-scene.js";

const scratch = document.createElement("canvas").getContext("2d");
const WEAK = new Set(["a", "an", "the", "of", "to", "and", "or", "in", "on", "at", "for", "by", "with", "is", "it", "as", "your", "our", "its"]);
export const setFont = (g, face, size) => { g.font = `${face.weight} ${size}px ${face.family}`; };

function* splits(count, lines, from = 0) {
  if (lines === 1) { yield [[from, count]]; return; }
  for (let cut = from + 1; cut <= count - lines + 1; cut++) for (const rest of splits(count, lines - 1, cut)) yield [[from, cut], ...rest];
}

export function lockup(text, box, face, { maxLines = 4, minSize = 24, maxSize = 400, justify = true, align = "left", valign = "middle",
                                         leading = face.upper ? 0.93 : 0.98, spread = 1.9, label = "text" } = {}) {
  const source = String(text).trim().replace(/\s+/g, " ");
  const words = (face.upper ? source.toLocaleUpperCase() : source).split(" ").filter(Boolean);
  if (!words.length) throw new Error(`${label} is empty`);
  setFont(scratch, face, 100);
  // Set capitals sit tight, so a line with a comma or a tail needs room before the next one.
  const drop = (line) => leading + (face.upper && /[,;Q]/.test(line) ? 0.13 : 0);
  const track = face.track || 0;
  const width = (s) => scratch.measureText(s).width / 100 + track * s.length;
  let best = null;
  for (let n = 1; n <= Math.min(maxLines, words.length); n++) {
    for (const cut of splits(words.length, n)) {
      const lines = cut.map(([a, b]) => words.slice(a, b).join(" ")), widths = lines.map(width);
      let sizes = widths.map((w) => Math.min(maxSize, box.w / w));
      const smallest = Math.min(...sizes);
      sizes = sizes.map((s) => (justify ? Math.min(s, smallest * spread) : smallest));
      const height = sizes.reduce((sum, s, i) => sum + s * (i < sizes.length - 1 ? drop(lines[i]) : Math.min(leading, 0.76)), 0);
      const k = Math.min(1, box.h / height);
      sizes = sizes.map((s) => s * k);
      if (Math.min(...sizes) < minSize) continue;
      let score = justify ? sizes.reduce((sum, s, i) => sum + s * s * widths[i], 0) : sizes[0] * (1 + 0.12 * Math.min(...widths) / Math.max(...widths));
      lines.forEach((line, i) => {
        const last = line.split(" ").at(-1).toLowerCase();
        if (WEAK.has(line.toLowerCase())) score *= 0.55;
        else if (i < lines.length - 1 && WEAK.has(last)) score *= 0.9;
      });
      if (!best || score > best.score) best = { score, lines, sizes, widths };
    }
  }
  if (!best) throw new Error(`${label} "${source.slice(0, 40)}" does not fit the layout; shorten it`);
  const block = best.sizes.reduce((sum, s, i) => sum + s * (i < best.sizes.length - 1 ? drop(best.lines[i]) : Math.min(leading, 0.76)), 0);
  let y = valign === "top" ? box.y : valign === "bottom" ? box.y + box.h - block : box.y + (box.h - block) / 2;
  let index = 0;
  const lines = best.lines.map((line, i) => {
    const size = best.sizes[i], w = best.widths[i] * size;
    const x = align === "center" ? box.x + (box.w - w) / 2 : align === "right" ? box.x + box.w - w : box.x;
    const base = y + size * 0.76;
    y += size * drop(line);
    let at = "";
    const parts = line.split(" ").map((word) => {
      const left = width(at) * size, part = { word, x: x + left, w: width(word) * size, k: index++ };
      at += word + " ";
      return part;
    });
    return { text: line, size, x, y: base, w, parts };
  });
  const last = lines.at(-1);
  return { lines, face, words: index, x: Math.min(...lines.map((l) => l.x)), y: lines[0].y - lines[0].size * 0.76, height: block,
           w: Math.max(...lines.map((l) => l.w)), end: { x: last.x + last.w, y: last.y, size: last.size } };
}

function write(g, face, size, text, x, y) {
  setFont(g, face, size);
  g.letterSpacing = `${(face.track || 0) * size}px`;
  g.fillText(text, x, y);
  g.letterSpacing = "0px";
}

// How long the entrance of a lockup takes, so a shot can plan its camera and its hold.
export const entranceSeconds = (L, { stagger = 0.09, rise = 0.6 } = {}) => (L.words - 1) * stagger + rise;

// entry: rise (behind the line), stamp (slapped down), pop (spring), letters (cascade), type (typewriter), fade
export function drawLockup(g, L, t, { entry = "rise", stagger = 0.09, rise = 0.6, color = "#fff", accent = null, emphasis = "", alpha = 1 } = {}) {
  const wanted = emphasis.trim().toLocaleLowerCase();
  g.textBaseline = "alphabetic"; g.textAlign = "left";
  for (const line of L.lines) for (const part of line.parts) {
    const local = t - part.k * stagger, bare = part.word.toLocaleLowerCase().replace(/[^\p{L}\p{N}%]/gu, "");
    if (local <= 0) continue;
    const size = line.size;
    g.save();
    g.fillStyle = accent && wanted && wanted.split(/\s+/).some((w) => w.replace(/[^\p{L}\p{N}%]/gu, "") === bare) ? accent : color;
    g.globalAlpha *= alpha;
    if (entry === "rise") {
      const p = ease.outExpo(clamp(local / rise));
      g.beginPath(); g.rect(part.x - size * 0.2, line.y - size * 0.98, part.w + size * 0.4, size * 1.24); g.clip();
      write(g, L.face, size, part.word, part.x, line.y + (1 - p) * size * 1.05);
    } else if (entry === "stamp" || entry === "pop") {
      const p = entry === "stamp" ? ease.outBack(clamp(local / (rise * 0.55)), 1.4) : spring(local, { stiffness: 13, damping: 0.42 });
      const s = entry === "stamp" ? lerp(1.5, 1, p) : p, cx = part.x + part.w / 2, cy = line.y - size * 0.36;
      if (entry === "stamp") g.globalAlpha *= clamp(local / 0.07);
      g.translate(cx, cy); g.rotate(entry === "stamp" ? (1 - p) * 0.09 : (1 - p) * -0.12); g.scale(s, s); g.translate(-cx, -cy);
      write(g, L.face, size, part.word, part.x, line.y);
    } else if (entry === "letters") {
      setFont(g, L.face, size); g.letterSpacing = `${(L.face.track || 0) * size}px`;
      const chars = [...part.word], base = g.globalAlpha;
      let before = "";
      chars.forEach((ch, i) => {
        const p = ease.outCubic(clamp((local - i * 0.035) / (rise * 1.5)));
        g.globalAlpha = base * p;
        g.fillText(ch, part.x + g.measureText(before).width + (1 - p) * size * 0.16, line.y);
        before += ch;
      });
      g.letterSpacing = "0px";
    } else if (entry === "type") {
      const chars = [...part.word], shown = Math.min(chars.length, Math.floor(local / (stagger / Math.max(1, chars.length))) + 1);
      write(g, L.face, size, chars.slice(0, shown).join(""), part.x, line.y);
    } else {
      g.globalAlpha *= ease.outCubic(clamp(local / rise));
      write(g, L.face, size, part.word, part.x, line.y);
    }
    g.restore();
  }
}

// Plain fitted copy (notes, captions): one size, no reveal of its own.
export function note(text, box, face, options) { return lockup(text, box, face, { justify: false, leading: 1.18, ...options }); }
export function drawNote(g, L, color, alpha = 1) {
  g.save(); g.textBaseline = "alphabetic"; g.textAlign = "left"; g.fillStyle = color; g.globalAlpha *= alpha;
  for (const line of L.lines) write(g, L.face, line.size, line.text, line.x, line.y);
  g.restore();
}
