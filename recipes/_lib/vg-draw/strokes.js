// vg-draw/strokes: a single-line hand-lettering font, line icons, hand jitter and
// progressive stroke reveal for whiteboard-style drawing (MIT).
//
// A "stroke" is a polyline [[x, y], ...] in pixels. Everything here produces
// strokes; `reveal` draws the first part of a list by total pen length, so text,
// icons, boxes and arrows all write themselves on in order.

import { clamp, rng } from "../vg-scene/vg-scene.js";

// ---- font -------------------------------------------------------------------------------
// Grid units: capitals sit from y=0 to the baseline at y=6, lowercase bodies from
// y=2.4, descenders to y=8. "width|stroke;stroke" with points "x,y".
const G = {
  A: "4|0,6 2,0 4,6;0.8,4 3.2,4", B: "3.6|0,0 0,6 2.4,6 3.6,5 3.6,4 2.4,3 0,3;0,0 2.2,0 3.2,0.9 3.2,2.1 2.2,3",
  C: "3.8|3.8,1 2.8,0 1.2,0 0,1.3 0,4.7 1.2,6 2.8,6 3.8,5", D: "3.8|0,0 0,6 2,6 3.8,4.4 3.8,1.6 2,0 0,0",
  E: "3.4|3.4,0 0,0 0,6 3.4,6;0,3 2.6,3", F: "3.4|3.4,0 0,0 0,6;0,3 2.6,3",
  G: "4|3.8,1 2.8,0 1.2,0 0,1.3 0,4.7 1.2,6 2.8,6 4,4.8 4,3.2 2.2,3.2", H: "3.8|0,0 0,6;3.8,0 3.8,6;0,3 3.8,3",
  I: "1.6|0,0 1.6,0;0.8,0 0.8,6;0,6 1.6,6", J: "3|3,0 3,4.6 2,6 1,6 0,4.8", K: "3.6|0,0 0,6;3.6,0 0,3.6;1.2,2.6 3.6,6",
  L: "3.2|0,0 0,6 3.2,6", M: "4.6|0,6 0,0 2.3,3.4 4.6,0 4.6,6", N: "3.8|0,6 0,0 3.8,6 3.8,0",
  O: "4.2|1.3,0 2.9,0 4.2,1.4 4.2,4.6 2.9,6 1.3,6 0,4.6 0,1.4 1.3,0", P: "3.6|0,6 0,0 2.4,0 3.6,1 3.6,2.2 2.4,3.2 0,3.2",
  Q: "4.2|1.3,0 2.9,0 4.2,1.4 4.2,4.6 2.9,6 1.3,6 0,4.6 0,1.4 1.3,0;2.6,4.4 4.4,6.4", R: "3.6|0,6 0,0 2.4,0 3.6,1 3.6,2.2 2.4,3.2 0,3.2;1.8,3.2 3.6,6",
  S: "3.6|3.5,0.9 2.5,0 1.1,0 0.1,0.9 0.1,2 1.1,2.8 2.5,3.2 3.6,4 3.6,5.1 2.5,6 1.1,6 0,5.1", T: "3.8|0,0 3.8,0;1.9,0 1.9,6",
  U: "3.8|0,0 0,4.6 1.2,6 2.6,6 3.8,4.6 3.8,0", V: "4|0,0 2,6 4,0", W: "5.6|0,0 1.4,6 2.8,1.8 4.2,6 5.6,0",
  X: "3.8|0,0 3.8,6;3.8,0 0,6", Y: "3.8|0,0 1.9,3 3.8,0;1.9,3 1.9,6", Z: "3.6|0,0 3.6,0 0,6 3.6,6",
  a: "3|0.2,3 1,2.4 2.2,2.4 3,3.2 3,6;3,4 1,4.1 0,4.8 0,5.3 0.8,6 2,6 3,5.1", b: "3|0,0 0,6;0,3.4 1,2.4 2,2.4 3,3.4 3,5 2,6 1,6 0,5",
  c: "2.8|2.8,3 2,2.4 1,2.4 0,3.4 0,5 1,6 2,6 2.8,5.4", d: "3|3,0 3,6;3,3.4 2,2.4 1,2.4 0,3.4 0,5 1,6 2,6 3,5",
  e: "3|0,4.2 3,4.2 3,3.4 2,2.4 1,2.4 0,3.4 0,5 1,6 2.2,6 2.9,5.5", f: "2.4|2.4,0.2 1.6,0 0.9,0.8 0.9,6;0,2.4 2.1,2.4",
  g: "3|3,2.4 3,7 2,8 0.6,7.8;3,3.4 2,2.4 1,2.4 0,3.4 0,4.8 1,5.8 2,5.8 3,4.8", h: "3|0,0 0,6;0,3.4 1,2.4 2.2,2.4 3,3.2 3,6",
  i: "0.6|0.3,2.4 0.3,6;0.3,0.8 0.3,1.1", j: "1.6|1.4,2.4 1.4,7 0.6,8 0,7.8;1.4,0.8 1.4,1.1",
  k: "2.8|0,0 0,6;2.6,2.4 0,4.6;1,3.9 2.8,6", l: "1.1|0.2,0 0.2,5.2 1,6", m: "4.6|0,2.4 0,6;0,3.2 0.8,2.4 1.6,2.4 2.3,3.2 2.3,6;2.3,3.2 3.1,2.4 3.9,2.4 4.6,3.2 4.6,6",
  n: "3|0,2.4 0,6;0,3.4 1,2.4 2.2,2.4 3,3.2 3,6", o: "3|1,2.4 2,2.4 3,3.4 3,5 2,6 1,6 0,5 0,3.4 1,2.4",
  p: "3|0,2.4 0,8;0,3.4 1,2.4 2,2.4 3,3.4 3,5 2,6 1,6 0,5", q: "3|3,2.4 3,8;3,3.4 2,2.4 1,2.4 0,3.4 0,5 1,6 2,6 3,5",
  r: "2.4|0,2.4 0,6;0,3.5 1.1,2.4 2.4,2.5", s: "2.7|2.6,2.9 1.8,2.4 0.8,2.4 0.1,3 0.2,3.8 1,4.2 1.9,4.4 2.7,4.9 2.6,5.5 1.8,6 0.8,6 0,5.5",
  t: "2.4|0.9,0.8 0.9,5.2 1.6,6 2.4,5.8;0,2.4 2.1,2.4", u: "3|0,2.4 0,5.2 0.8,6 2,6 3,5;3,2.4 3,6", v: "3|0,2.4 1.5,6 3,2.4",
  w: "4.6|0,2.4 1.1,6 2.3,3 3.5,6 4.6,2.4", x: "2.8|0,2.4 2.8,6;2.8,2.4 0,6", y: "3|0,2.4 1.5,6;3,2.4 0.9,7.6 0.1,8", z: "2.7|0,2.4 2.7,2.4 0,6 2.7,6",
  0: "3.6|1.1,0 2.5,0 3.6,1.4 3.6,4.6 2.5,6 1.1,6 0,4.6 0,1.4 1.1,0", 1: "2.4|0,1.2 1.4,0 1.4,6;0,6 2.6,6",
  2: "3.4|0,1.2 1,0 2.4,0 3.4,1 3.4,2.2 0,6 3.4,6", 3: "3.4|0,0.6 1,0 2.4,0 3.4,0.9 3.4,2.1 2.4,2.9 1.2,3;2.4,2.9 3.4,3.9 3.4,5.1 2.4,6 1,6 0,5.4",
  4: "3.8|2.8,6 2.8,0 0,4.2 3.8,4.2", 5: "3.4|3.2,0 0.3,0 0.1,2.8 1.2,2.4 2.4,2.4 3.4,3.4 3.4,4.9 2.3,6 1,6 0,5.3",
  6: "3.5|3,0.2 1.6,0.2 0.4,1.8 0,3.8 0.2,5 1.2,6 2.5,6 3.5,5 3.5,3.9 2.5,3 1.2,3 0.1,3.9", 7: "3.4|0,0 3.4,0 1.2,6",
  8: "3.5|1.1,0 2.4,0 3.3,0.8 3.3,2.1 2.4,2.9 1.1,2.9 0.2,2.1 0.2,0.8 1.1,0;1.1,2.9 0,3.9 0,5 1.1,6 2.4,6 3.5,5 3.5,3.9 2.4,2.9",
  9: "3.5|3.4,2.1 2.3,3 1,3 0,2.1 0,1 1,0 2.3,0 3.3,1 3.5,2.2 3.1,4.2 1.9,5.8 0.5,5.8",
  ".": "0.6|0.2,5.7 0.4,6", ",": "1|0.7,5.7 0.6,6.2 0.1,7", "!": "0.6|0.3,0 0.3,4.2;0.3,5.7 0.3,6", "?": "3|0,1.1 0.9,0 2.1,0 3,1 3,2 1.5,3.2 1.5,4.2;1.5,5.7 1.5,6",
  "'": "0.8|0.6,0 0.3,1.5", '"': "1.8|0.4,0 0.2,1.5;1.6,0 1.4,1.5", "-": "2.2|0,3.4 2.2,3.4", "–": "3.4|0,3.4 3.4,3.4", ":": "0.6|0.3,2.8 0.3,3.1;0.3,5.7 0.3,6",
  ";": "1|0.6,2.8 0.6,3.1;0.7,5.7 0.1,7", "(": "1.4|1.4,0 0.3,1.8 0.3,4.4 1.4,6.4", ")": "1.4|0,0 1.1,1.8 1.1,4.4 0,6.4",
  "/": "2.6|0,6.4 2.6,0", "+": "3|1.5,1.8 1.5,5;0,3.4 3,3.4", "=": "3|0,2.6 3,2.6;0,4.4 3,4.4", "%": "4|0,6 4,0;0.4,0 1.4,0 1.4,1.6 0.4,1.6 0.4,0;2.6,4.4 3.6,4.4 3.6,6 2.6,6 2.6,4.4",
  "$": "3.6|3.4,1.4 2.4,0.8 1.1,0.8 0.2,1.6 0.2,2.4 1.1,3 2.5,3.3 3.5,3.9 3.5,4.7 2.5,5.4 1.1,5.4 0.1,4.8;1.8,-0.2 1.8,6.4",
  "€": "4|4,0.9 3,0 2.1,0 1,1.3 0.8,3 1,4.7 2.1,6 3,6 4,5.1;0,2.3 2.8,2.3;0,3.7 2.6,3.7",
  "£": "3.4|3.2,0.8 2.4,0 1.6,0 0.9,0.9 0.9,4.4 0,6 3.4,6;0,3.2 2.4,3.2",
  "&": "4|4,6 1,2 0.8,0.8 1.5,0 2.3,0 2.8,0.8 2.5,1.9 0.4,3.4 0,4.6 0.6,5.7 1.7,6 2.7,5.6 4,3.4",
  "#": "3.8|1.4,0 0.8,6;3,0 2.4,6;0,2 3.8,2;0,4 3.6,4", "°": "1.8|0.4,0 1.4,0 1.8,0.5 1.8,1.2 1.4,1.7 0.4,1.7 0,1.2 0,0.5 0.4,0",
  "<": "3|3,1.6 0,3.6 3,5.6", ">": "3|0,1.6 3,3.6 0,5.6", "*": "2.4|1.2,0.4 1.2,3;0,1 2.4,2.4;2.4,1 0,2.4",
  "×": "2.8|0,2 2.8,4.8;2.8,2 0,4.8", "→": "4.2|0,3.4 4.2,3.4;2.6,1.8 4.2,3.4 2.6,5",
};
const SWAPS = { "‘": "'", "’": "'", "“": '"', "”": '"', "—": "–", "−": "-", " ": " ", " ": " ", "…": "...", " ": " ", "µ": "u" };
const MARKS = {   // drawn above the letter: [x offsets from centre, y above its top]
  "̀": [[-0.6, -1.7], [0.4, -0.8]], "́": [[-0.4, -0.8], [0.6, -1.7]], "̂": [[-0.9, -0.8], [0, -1.6], [0.9, -0.8]],
  "̃": [[-1, -0.9], [-0.4, -1.5], [0.4, -0.9], [1, -1.5]], "̌": [[-0.9, -1.6], [0, -0.8], [0.9, -1.6]],
  "̊": [[-0.5, -1.2], [0, -1.7], [0.5, -1.2], [0, -0.7], [-0.5, -1.2]], "̄": [[-0.9, -1.2], [0.9, -1.2]],
  "̆": [[-0.8, -1.6], [0, -0.9], [0.8, -1.6]], "̇": [[0, -1.3], [0, -1.0]], "̋": [[-0.7, -0.8], [-0.1, -1.7]],
};

const parsed = new Map();
function glyph(ch) {
  if (!parsed.has(ch)) {
    const [width, body] = G[ch].split("|");
    parsed.set(ch, { width: Number(width), strokes: body.split(";").map((s) => s.split(" ").map((p) => p.split(",").map(Number))) });
  }
  return parsed.get(ch);
}
const SPACE = 2.6, TRACK = 1.3;

// Cells [{ch, marks, cedilla}] for a string; throws on a character the font lacks.
function cells(text) {
  const out = [];
  const swapped = [...String(text)].map((ch) => SWAPS[ch] || ch).join("");
  for (const ch of swapped.normalize("NFD")) {
    if (MARKS[ch] && out.length) out[out.length - 1].marks.push(ch);
    else if (ch === "̈" && out.length) out[out.length - 1].umlaut = true;
    else if ((ch === "̧" || ch === "̨") && out.length) out[out.length - 1].cedilla = true;
    else if (ch === " " || G[ch]) out.push({ ch, marks: [] });
    else throw new Error(`hand lettering "${String(text).slice(0, 40)}" uses a character the stroke font lacks (${ch}); shorten or respell it`);
  }
  return out;
}

// Width of one line at a cap height of `size` pixels.
export function measure(text, size) {
  const u = size / 6;
  return cells(text).reduce((w, c) => w + (c.ch === " " ? SPACE : glyph(c.ch).width + TRACK), -TRACK) * u;
}

export function wrapText(text, size, maxWidth, maxLines) {
  const lines = [];
  let line = "";
  for (const word of String(text).trim().split(/\s+/)) {
    if (measure(word, size) > maxWidth) return null;
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next, size) > maxWidth) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines.length <= maxLines ? lines : null;
}

export const LEADING = 1.75;
// Largest cap height (down from max) that fits the box; throws below min.
export function fitHand(text, { maxSize, minSize, maxWidth, maxLines = 2, maxHeight = Infinity, label = "text" }) {
  for (let size = Math.floor(maxSize); size >= Math.ceil(minSize); size -= 1) {
    let lines = wrapText(text, size, maxWidth, maxLines);
    if (!lines) continue;
    // Balance: the narrowest measure that keeps the line count avoids orphan words.
    for (let w = maxWidth; lines.length > 1 && w > maxWidth * 0.4; w -= size * 0.5) {
      const narrower = wrapText(text, size, w, lines.length);
      if (!narrower) break;
      lines = narrower;
    }
    const height = size * (1 + (lines.length - 1) * LEADING);
    if (height <= maxHeight) return { lines, size, height, width: Math.max(...lines.map((l) => measure(l, size))) };
  }
  throw new Error(`${label} "${String(text).slice(0, 40)}" does not fit the layout; shorten it`);
}

// Strokes for a fitted block, in writing order. y is the top of the first capitals.
export function letter(block, x, y, { align = "center", slant = 0 } = {}) {
  const out = [], u = block.size / 6;
  block.lines.forEach((line, i) => {
    const w = measure(line, block.size);
    let cx = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
    const top = y + i * block.size * LEADING;
    const at = ([px, py]) => [cx + (px + (6 - py) * slant) * u, top + py * u];
    for (const cell of cells(line)) {
      if (cell.ch === " ") { cx += SPACE * u; continue; }
      const g = glyph(cell.ch);
      for (const stroke of g.strokes) out.push(stroke.map(at));
      const over = /[a-z]/.test(cell.ch) && !"bdfhklt".includes(cell.ch) ? 2.4 : 0, mid = g.width / 2;
      for (const mark of cell.marks) out.push(MARKS[mark].map(([dx, dy]) => at([mid + dx, over + dy])));
      if (cell.umlaut) for (const dx of [-0.8, 0.8]) out.push([at([mid + dx, over - 1.3]), at([mid + dx, over - 1.0])]);
      if (cell.cedilla) out.push([[mid, 6], [mid + 0.4, 7], [mid - 0.5, 7.8]].map(at));
      cx += (g.width + TRACK) * u;
    }
  });
  return out;
}

// ---- icons ---------------------------------------------------------------------------------
// Line drawings on a 10x10 grid, same stroke syntax as the font.
const ICONS = {
  bulb: "3.4,6.6 3.4,6 2.2,4.6 1.8,3.2 2.4,1.6 3.6,0.6 5,0.3 6.4,0.6 7.6,1.6 8.2,3.2 7.8,4.6 6.6,6 6.6,6.6 3.4,6.6;3.6,7.8 6.4,7.8;4,9 6,9;4,4 5,5.2 6,4",
  person: "5,0.4 6.4,0.9 6.9,2.3 6.4,3.7 5,4.2 3.6,3.7 3.1,2.3 3.6,0.9 5,0.4;1.2,9.6 1.6,7 3,5.6 5,5.2 7,5.6 8.4,7 8.8,9.6",
  gear: "5,0.4 6,0.6 6.2,1.9 7.4,2.4 8.5,1.7 9.2,2.7 8.4,3.7 8.8,4.9 10,5.2 9.7,6.4 8.4,6.5 7.8,7.5 8.4,8.7 7.3,9.3 6.4,8.4 5.1,8.6 4.6,9.8 3.5,9.4 3.5,8.2 2.5,7.5 1.3,8 0.7,6.9 1.6,6 1.4,4.8 0.2,4.3 0.7,3.2 2,3.2 2.7,2.3 2.3,1.1 3.4,0.6 4.2,1.5 5,0.4;5,3.4 6.4,4.1 6.6,5.4 5.6,6.5 4.3,6.4 3.4,5.4 3.6,4.1 5,3.4",
  document: "1.8,0.4 6.4,0.4 8.4,2.4 8.4,9.6 1.8,9.6 1.8,0.4;6.4,0.4 6.4,2.4 8.4,2.4;3.2,4.2 7,4.2;3.2,5.8 7,5.8;3.2,7.4 5.6,7.4",
  search: "4,0.6 6,1.2 7.2,2.8 7.4,4.8 6.2,6.4 4.4,7.2 2.4,6.8 1,5.4 0.7,3.4 1.4,1.8 2.6,0.9 4,0.6;6.4,6.4 9.4,9.4;2.6,3 3.4,2.2",
  chart: "0.8,0.6 0.8,9.4 9.6,9.4;2.4,9.4 2.4,6.4 3.8,6.4 3.8,9.4;4.8,9.4 4.8,4.4 6.2,4.4 6.2,9.4;7.2,9.4 7.2,1.8 8.6,1.8 8.6,9.4",
  clock: "5,0.4 7.4,1 9,2.6 9.6,5 9,7.4 7.4,9 5,9.6 2.6,9 1,7.4 0.4,5 1,2.6 2.6,1 5,0.4;5,2.4 5,5 7,6.4",
  check: "5,0.4 7.4,1 9,2.6 9.6,5 9,7.4 7.4,9 5,9.6 2.6,9 1,7.4 0.4,5 1,2.6 2.6,1 5,0.4;2.8,5.2 4.4,6.8 7.4,3.4",
  leaf: "1.4,8.6 1,5.6 2.2,3 4.8,1.4 9,0.8 9,4.8 7.4,7.2 5,8.6 1.4,8.6;0.6,9.6 3,6.6 5.4,4.6 7.4,3",
  house: "0.6,4.8 5,0.8 9.4,4.8;1.8,3.8 1.8,9.4 8.2,9.4 8.2,3.8;4,9.4 4,6.2 6,6.2 6,9.4",
  book: "5,2 3.4,1 0.8,1 0.8,8.4 3.4,8.4 5,9.4 6.6,8.4 9.2,8.4 9.2,1 6.6,1 5,2 5,9.4",
  phone: "2.8,0.4 7.2,0.4 7.8,1 7.8,9 7.2,9.6 2.8,9.6 2.2,9 2.2,1 2.8,0.4;4.2,1.4 5.8,1.4;4.6,8.4 5.4,8.4",
  cloud: "2.4,8 0.8,7.2 0.5,5.8 1.4,4.6 2.8,4.4 3.2,2.8 4.6,1.8 6.4,2 7.4,3.2 7.6,4.4 9,4.8 9.6,6.2 8.8,7.6 7.4,8 2.4,8",
  drop: "5,0.4 7.2,3.8 8,6 7.6,7.8 6.4,9.2 5,9.6 3.6,9.2 2.4,7.8 2,6 2.8,3.8 5,0.4;3.4,6.4 3.8,7.6 4.8,8.2",
  sun: "5,2.8 6.6,3.4 7.2,5 6.6,6.6 5,7.2 3.4,6.6 2.8,5 3.4,3.4 5,2.8;5,0.2 5,1.6;5,8.4 5,9.8;0.2,5 1.6,5;8.4,5 9.8,5;1.6,1.6 2.6,2.6;7.4,7.4 8.4,8.4;8.4,1.6 7.4,2.6;2.6,7.4 1.6,8.4",
  coin: "5,0.4 7.4,1 9,2.6 9.6,5 9,7.4 7.4,9 5,9.6 2.6,9 1,7.4 0.4,5 1,2.6 2.6,1 5,0.4;6.4,3.4 5.4,2.8 4.2,2.9 3.6,3.8 4.2,4.6 5.8,5.4 6.4,6.2 5.8,7.1 4.6,7.2 3.6,6.6;5,1.8 5,8.2",
};
export const ICON_NAMES = Object.keys(ICONS);
export function icon(name, cx, cy, size) {
  if (!ICONS[name]) throw new Error(`unknown icon "${name}"`);
  return ICONS[name].split(";").map((s) => s.split(" ").map((p) => {
    const [x, y] = p.split(",").map(Number);
    return [cx + ((x - 5) / 10) * size, cy + ((y - 5) / 10) * size];
  }));
}

// ---- drawn shapes ------------------------------------------------------------------------------
// A loose loop that overshoots where it started, like a quick circle with a marker.
export function loop(cx, cy, rx, ry, seed = 1, overshoot = 0.35) {
  const r = rng(seed), from = -2.2 + r() * 0.5, steps = 40;
  return [Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + (i / steps) * (Math.PI * 2 + overshoot), wob = 1 + Math.sin(a * 2 + r() * 0.02 + seed) * 0.025 + (i / steps) * 0.03;
    return [cx + Math.cos(a) * rx * wob, cy + Math.sin(a) * ry * wob];
  })];
}
export function box(x, y, w, h, seed = 1) {
  const r = rng(seed), j = () => (r() - 0.5) * Math.min(w, h) * 0.035;
  return [[[x + j(), y + j()], [x + w + j(), y + j()], [x + w + j(), y + h + j()], [x + j(), y + h + j()], [x + j(), y - h * 0.02]]];
}
// An arrow that bows sideways, with a two-stroke head.
export function arrow(from, to, bend = 0.18, head = 20) {
  const mx = (from[0] + to[0]) / 2 - (to[1] - from[1]) * bend, my = (from[1] + to[1]) / 2 + (to[0] - from[0]) * bend;
  const shaft = Array.from({ length: 21 }, (_, i) => {
    const k = i / 20, a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, c = k * k;
    return [a * from[0] + b * mx + c * to[0], a * from[1] + b * my + c * to[1]];
  });
  const angle = Math.atan2(to[1] - my, to[0] - mx);
  const wing = (turn) => [[to[0] - Math.cos(angle + turn) * head, to[1] - Math.sin(angle + turn) * head], [to[0], to[1]]];
  return [shaft, wing(0.5), wing(-0.5)];
}

// ---- pen -------------------------------------------------------------------------------------------
// Split long segments and nudge points so lines look drawn by hand, not plotted.
export function handJitter(strokes, amount, seed = 1, step = 26) {
  const r = rng(seed);
  return strokes.map((stroke) => {
    const out = [];
    stroke.forEach((p, i) => {
      if (i) {
        const prev = stroke[i - 1], n = Math.floor(Math.hypot(p[0] - prev[0], p[1] - prev[1]) / step);
        for (let k = 1; k <= n; k++) out.push([prev[0] + ((p[0] - prev[0]) * k) / (n + 1), prev[1] + ((p[1] - prev[1]) * k) / (n + 1)]);
      }
      out.push(p);
    });
    return out.map(([x, y]) => [x + (r() - 0.5) * amount * 2, y + (r() - 0.5) * amount * 2]);
  });
}

export function lengths(strokes) {
  let total = 0;
  const each = strokes.map((s) => {
    const len = s.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0), 0) + 1;
    total += len;
    return len;
  });
  return { each, total };
}

// Draw the first `progress` (0..1) of the pen length. Returns the pen tip while drawing.
export function reveal(ctx, strokes, progress, { colour = "#111", width = 6, alpha = 1 } = {}) {
  const k = clamp(progress);
  if (k <= 0 || !strokes.length) return null;
  const { each, total } = lengths(strokes);
  let left = total * k, tip = null;
  ctx.save();
  ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.globalAlpha = alpha;
  for (let i = 0; i < strokes.length && left > 0; i++) {
    const s = strokes[i];
    ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]);
    let budget = Math.min(left, each[i]);
    left -= each[i];
    for (let p = 1; p < s.length && budget > 0; p++) {
      const [ax, ay] = s[p - 1], [bx, by] = s[p], len = Math.hypot(bx - ax, by - ay);
      const f = len > budget ? budget / len : 1;
      const end = [ax + (bx - ax) * f, ay + (by - ay) * f];
      ctx.lineTo(end[0], end[1]);
      budget -= len;
      tip = end;
    }
    ctx.stroke();
  }
  ctx.restore();
  return k < 1 ? tip : null;
}

// Count from 0 to the exact value; the last frame is the value itself, never a rounding of it.
export function countTo(value, progress, decimals) {
  const k = clamp(progress);
  if (k >= 1) return value;
  const f = 10 ** decimals;
  return Math.round(value * (1 - Math.pow(1 - k, 3)) * f) / f;
}
