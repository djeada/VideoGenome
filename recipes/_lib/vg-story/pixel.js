// vg-story/pixel: a fixed pixel grid, a hard-edged shape rasteriser, ordered
// dither and a 5x7 bitmap font (MIT). Nothing here antialiases: every pixel of
// the grid is one colour and is scaled to the frame by a whole number.

// ---- grid -------------------------------------------------------------------------------
export function grid(W, H, shortSide = 180) {
  const scale = Math.max(1, Math.round(Math.min(W, H) / shortSide));
  const gw = Math.ceil(W / scale), gh = Math.ceil(H / scale);
  const canvas = document.createElement("canvas");
  canvas.width = gw; canvas.height = gh;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(gw, gh);
  const pixels = new Uint32Array(image.data.buffer);
  return {
    gw, gh, scale, pixels,
    offset: [Math.floor((W - gw * scale) / 2), Math.floor((H - gh * scale) / 2)],
    // Blit to the output canvas with nearest-neighbour sampling.
    present(target) {
      ctx.putImageData(image, 0, 0);
      target.imageSmoothingEnabled = false;
      target.drawImage(canvas, this.offset[0], this.offset[1], gw * scale, gh * scale);
    },
    set(x, y, colour) { if (x >= 0 && y >= 0 && x < gw && y < gh) pixels[y * gw + x] = colour; },
    rect(x, y, w, h, colour) {
      const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y));
      const x1 = Math.min(gw, Math.round(x + w)), y1 = Math.min(gh, Math.round(y + h));
      for (let row = y0; row < y1; row++) pixels.fill(colour, row * gw + x0, row * gw + Math.max(x0, x1));
    },
  };
}

// "#rrggbb" as the little-endian RGBA word ImageData stores.
export function word(hex) {
  const v = parseInt(hex.slice(1), 16);
  return (0xff000000 | ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255)) >>> 0;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// True for the share `level` (0..1) of pixels, in a stable 4x4 ordered pattern.
export const dither = (x, y, level) => BAYER[(y & 3) * 4 + (x & 3)] < level * 16;

// ---- shapes -----------------------------------------------------------------------------
function segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
  const k = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
  return Math.hypot(px - ax - dx * k, py - ay - dy * k);
}
function inPolygon(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Calls put(x, y) for every grid cell whose centre a rig shape covers.
export function raster(shape, map, s, gw, gh, put) {
  let box, test;
  if (shape.t === "circ" || shape.t === "ell") {
    const [cx, cy] = map(shape.p);
    const rx = Math.max(0.6, (shape.t === "circ" ? shape.r : shape.rx) * s);
    const ry = Math.max(0.6, (shape.t === "circ" ? shape.r : shape.ry) * s);
    const c = Math.cos(shape.rot || 0), n = Math.sin(shape.rot || 0), reach = Math.max(rx, ry);
    box = [cx - reach, cy - reach, cx + reach, cy + reach];
    test = (x, y) => {
      const u = (x - cx) * c + (y - cy) * n, v = -(x - cx) * n + (y - cy) * c;
      return (u / rx) ** 2 + (v / ry) ** 2 <= 1;
    };
  } else if (shape.t === "cap") {
    const [ax, ay] = map(shape.a), [bx, by] = map(shape.b), r = Math.max(0.75, shape.r * s);
    box = [Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r];
    test = (x, y) => segmentDistance(x, y, ax, ay, bx, by) <= r;
  } else {
    const pts = shape.pts.map(map), r = shape.t === "line" ? Math.max(0.55, (shape.w * s) / 2) : 0;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    box = [Math.min(...xs) - r, Math.min(...ys) - r, Math.max(...xs) + r, Math.max(...ys) + r];
    test = shape.t === "line"
      ? (x, y) => pts.some((p, i) => i && segmentDistance(x, y, pts[i - 1][0], pts[i - 1][1], p[0], p[1]) <= r)
      : (x, y) => inPolygon(x, y, pts);
  }
  const x0 = Math.max(0, Math.floor(box[0])), x1 = Math.min(gw - 1, Math.ceil(box[2]));
  const y0 = Math.max(0, Math.floor(box[1])), y1 = Math.min(gh - 1, Math.ceil(box[3]));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (test(x + 0.5, y + 0.5)) put(x, y);
}

// A sprite layer: draw shapes, then composite with a one-pixel outline around them.
export function layer(g) {
  const buffer = new Uint32Array(g.gw * g.gh);
  return {
    draw(shape, map, s, colour) { raster(shape, map, s, g.gw, g.gh, (x, y) => { buffer[y * g.gw + x] = colour; }); },
    flush(outline) {
      const { gw, gh, pixels } = g;
      for (let y = 0; y < gh; y++) {
        for (let x = 0; x < gw; x++) {
          const i = y * gw + x;
          if (buffer[i]) pixels[i] = buffer[i];
          else if (outline && ((x && buffer[i - 1]) || (x < gw - 1 && buffer[i + 1]) || (y && buffer[i - gw]) || (y < gh - 1 && buffer[i + gw]))) pixels[i] = outline;
        }
      }
      buffer.fill(0);
    },
  };
}

// ---- 5x7 bitmap font ------------------------------------------------------------------------
// Seven rows per glyph, five bits per row, the high bit on the left.
const GLYPHS = {
  A: "0E11111F111111", B: "1E11111E11111E", C: "0E11101010110E", D: "1C12111111121C", E: "1F10101E10101F",
  F: "1F10101E101010", G: "0E11101713110F", H: "1111111F111111", I: "0E04040404040E", J: "0702020202120C",
  K: "11121418141211", L: "1010101010101F", M: "111B1515111111", N: "11111915131111", O: "0E11111111110E",
  P: "1E11111E101010", Q: "0E11111115120D", R: "1E11111E141211", S: "0F10100E01011E", T: "1F040404040404",
  U: "1111111111110E", V: "11111111110A04", W: "1111111515150A", X: "11110A040A1111", Y: "11110A04040404",
  Z: "1F01020408101F",
  0: "0E11131519110E", 1: "040C040404040E", 2: "0E11010204081F", 3: "1F02040201110E", 4: "02060A121F0202",
  5: "1F101E0101110E", 6: "0608101E11110E", 7: "1F010204080808", 8: "0E11110E11110E", 9: "0E11110F01020C",
  " ": "00000000000000", ".": "00000000000C0C", ",": "000000000C0408", "!": "04040404040004",
  "?": "0E110102040004", "'": "0C040800000000", '"': "0A0A0A00000000", "-": "0000001F000000",
  ":": "000C0C000C0C00", ";": "000C0C000C0408", "(": "02040808080402", ")": "08040202020408",
  "&": "0C12140815120D", "%": "18190204081303", "+": "0004041F040400", "/": "00010204081000",
  "$": "040F140E051E04", "#": "0A0A1F0A1F0A0A", "€": "07081E081E0807", "£": "0609081E08081F",
  "=": "00001F001F0000", "*": "0004150E150400", "@": "0E11010D15150E", "_": "0000000000001F",
  "Ø": "0E13151515190E", "Æ": "0F14141F14141F", "Ł": "1010141810101F",
};
const MARKS = {   // two rows drawn above the letter
  "̀": "0804", "́": "0204", "̂": "040A", "̃": "0D16", "̈": "000A", "̊": "040A",
  "̌": "0A04", "̄": "001F", "̆": "110E", "̇": "0004", "̋": "0912",
};
const SWAPS = { "‘": "'", "’": "'", "“": '"', "”": '"', "–": "-", "—": "-", "…": "...", " ": " ", "«": '"', "»": '"' };

const rows = (hex) => {
  const clean = hex.replace(/\s/g, "");
  return Array.from({ length: clean.length / 2 }, (_, i) => parseInt(clean.slice(i * 2, i * 2 + 2), 16));
};

// Upper-case cells [{base, mark, cedilla}]; throws on a character the font lacks.
export function glyphs(text) {
  const upper = [...String(text)].map((ch) => SWAPS[ch] || ch).join("").toUpperCase();
  const cells = [];
  for (const ch of upper.normalize("NFD")) {
    if (MARKS[ch] && cells.length) cells[cells.length - 1].mark = ch;
    else if ((ch === "̧" || ch === "̨") && cells.length) cells[cells.length - 1].cedilla = true;
    else if (ch === "¿" || ch === "¡") cells.push({ base: ch === "¿" ? "?" : "!", flip: true });
    else if (GLYPHS[ch]) cells.push({ base: ch });
    else throw new Error(`pixel text "${String(text).slice(0, 40)}" uses a character the pixel font lacks (${ch}); shorten or respell it`);
  }
  return cells;
}

export const CELL = 6, LINE = 11;   // advance per character and per line, in font dots
export const textWidth = (text, dot = 1) => Math.max(0, glyphs(text).length * CELL - 1) * dot;

// Greedy wrap into at most `maxLines` lines of `cols` characters, or null.
export function wrapCells(text, cols, maxLines) {
  const lines = [];
  let line = "";
  for (const wordText of String(text).trim().split(/\s+/)) {
    if (glyphs(wordText).length > cols) return null;
    const next = line ? `${line} ${wordText}` : wordText;
    if (line && glyphs(next).length > cols) { lines.push(line); line = wordText; } else line = next;
  }
  if (line) lines.push(line);
  return lines.length <= maxLines ? lines : null;
}

// Fit copy into a width and height in grid pixels, trying the larger dot sizes first.
export function fitPixels(text, { width, height, dots = [1], maxLines = 3, label = "text" }) {
  for (const dot of dots) {
    const lines = wrapCells(text, Math.floor((width / dot + 1) / CELL), maxLines);
    if (lines && (lines.length * LINE - 3) * dot <= height) {
      return { lines, dot, width: Math.max(...lines.map((l) => textWidth(l, dot))), height: (lines.length * LINE - 3) * dot };
    }
  }
  throw new Error(`${label} "${String(text).slice(0, 40)}" does not fit the pixel layout; shorten it`);
}

export function drawText(g, text, x, y, colour, dot = 1) {
  glyphs(text).forEach((cell, i) => {
    const left = Math.round(x) + i * CELL * dot, top = Math.round(y);
    const body = rows(GLYPHS[cell.base]);
    if (cell.flip) body.reverse();
    const put = (bits, row) => { for (let col = 0; col < 5; col++) if (bits & (16 >> col)) g.rect(left + col * dot, top + row * dot, dot, dot, colour); };
    body.forEach(put);
    if (cell.mark) rows(MARKS[cell.mark]).forEach((bits, r) => put(bits, r - 2));
    if (cell.cedilla) { put(0x04, 7); put(0x08, 8); }
  });
}
