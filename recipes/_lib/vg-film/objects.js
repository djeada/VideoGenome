// vg-film/objects: sixteen original props drawn as shapes, in six render families (MIT).
//
// Each prop is a list of parts on a 100 x 100 sheet with a material; the family decides how a
// material is shaded, so one drawing serves a flat poster, a halftone print, a soft render,
// brushed metal, a glowing outline or a line drawing. Vector shapes stay crisp in a close-up.
// Generic objects only: no brands, no logos, and they illustrate, they do not prove.
import { mix, rgba, luminance } from "../vg-scene/vg-scene.js";

const P = () => new Path2D();
const poly = (...pts) => { const p = P(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
const box = (x, y, w, h, r = 0) => { const p = P(); p.roundRect(x, y, w, h, r); return p; };
const disc = (x, y, rx, ry = rx) => { const p = P(); p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); return p; };
const ring = (x, y, r, inner) => { const p = P(); p.arc(x, y, r, 0, Math.PI * 2); p.arc(x, y, inner, 0, Math.PI * 2, true); return p; };
const d = (s) => new Path2D(s);

// Materials: a main, b second, c light, d dark, e third. `focus` is where a close-up looks, `pin` where a label points.
export const OBJECTS = {
  phone: { focus: [[44, 26], [60, 74]], pin: [71, 34], parts: [["d", box(27, 4, 46, 92, 9)], ["c", box(30.5, 9, 39, 82, 5)], ["a", box(34, 15, 32, 24, 4)], ["c", d("M39 33 L46 25 L52 30 L60 20 L60 35 L39 35Z")],
    ["b", disc(39, 48, 4)], ["d", box(46, 45.5, 19, 2.4, 1.2)], ["d", box(46, 49.6, 12, 1.8, 0.9)], ["e", disc(39, 60, 4)], ["d", box(46, 57.5, 19, 2.4, 1.2)], ["d", box(46, 61.6, 14, 1.8, 0.9)], ["a", box(34, 73, 32, 10, 5)], ["c", box(43, 77, 14, 2, 1)], ["d", box(43, 6, 14, 3, 1.5)]] },
  ticket: { focus: [[26, 44], [74, 58]], pin: [88, 34], parts: [["a", d("M6 28 H94 V42 A8 8 0 0 0 94 58 V72 H6 V58 A8 8 0 0 0 6 42Z")], ["c", box(16, 35, 44, 30, 2)], ["d", box(20, 40, 26, 4, 1)], ["b", box(20, 48, 36, 2.6, 1)], ["b", box(20, 53, 30, 2.6, 1)], ["e", disc(51, 41.5, 3.4)],
    ...[31, 38, 45, 52, 59, 66].map((y) => ["c", box(66.5, y, 1.8, 4, 0.9)]), ...[[74, 3], [78.4, 1.4], [81, 2.6], [85, 1.2]].map(([x, w]) => ["d", box(x, 37, w, 26, 0.3)])] },
  boat: { focus: [[56, 30], [30, 70]], pin: [80, 62], parts: [["d", box(48.6, 10, 2.6, 52, 1)], ["a", d("M53 12 C74 22 82 40 82 56 L53 56Z")], ["b", d("M46 18 C32 28 24 42 22 56 L46 56Z")], ["c", d("M53 40 L79.5 45 C81 49 82 53 82 56 L53 56Z")], ["d", d("M10 62 H92 C88 76 80 82 70 82 H30 C20 82 13 74 10 62Z")], ["e", d("M11.6 66 H90.6 C89.8 68.6 89 70 88 71.6 H14 C13 70 12.2 68 11.6 66Z")], ["e", d("M51 6 L64 9.5 L51 13Z")],
    ["b", d("M2 88 C10 82 18 82 26 88 S42 94 50 88 S66 82 74 88 S90 94 98 88 V96 H2Z")]] },
  clock: { focus: [[50, 34], [66, 60]], pin: [82, 30], parts: [["d", box(26, 84, 9, 10, 3)], ["d", box(65, 84, 9, 10, 3)], ["a", disc(50, 50, 40)], ["c", disc(50, 50, 32)], ...Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, s = i % 3 ? 0.9 : 1.7, r = 27; return ["d", disc(50 + Math.cos(a) * r, 50 + Math.sin(a) * r, s)]; }),
    ["d", d("M48.4 52 L49 28 H51 L51.6 52Z")], ["e", d("M49 48.2 L68 59 L66.6 61.6 L48 52Z")], ["d", disc(50, 50, 3.6)], ["b", disc(50, 50, 1.6)]] },
  bulb: { focus: [[44, 32], [50, 78]], pin: [76, 34], parts: [["a", d("M50 6 C29 6 18 21 18 37 C18 51 28 57 33 66 L35 72 H65 L67 66 C72 57 82 51 82 37 C82 21 71 6 50 6Z")], ["c", d("M32 20 C37 13 43 12 47 12 C38 16 32 24 30 34 C27 30 28 25 32 20Z")], ["d", d("M43 72 L38 44 L44 50 L50 42 L56 50 L62 44 L57 72 H54 L58 51.5 L55 54.5 L50 47.5 L45 54.5 L42 51.5 L46 72Z")],
    ["d", box(35, 73, 30, 5.6, 2.4)], ["b", box(36, 79.4, 28, 5, 2.2)], ["d", box(38, 85.2, 24, 5, 2.2)], ["d", d("M43 91 H57 L54 96 H46Z")]] },
  leaf: { focus: [[62, 34], [34, 70]], pin: [86, 26], parts: [["a", d("M14 86 C6 44 38 8 92 8 C96 60 62 96 14 86Z")], ["b", d("M14 86 C28 60 56 30 92 8 C96 60 62 96 14 86Z")], ...[[34, 62, 26, 34], [48, 47, 44, 20], [62, 34, 62, 13]].map(([x, y, u, v]) => ["c", d(`M${x} ${y} L${u} ${v} L${x + 2.4} ${y - 2.2}Z`)]), ...[[34, 62, 62, 68], [48, 47, 78, 50], [62, 34, 87, 32]].map(([x, y, u, v]) => ["c", d(`M${x} ${y} L${u} ${v} L${x + 2} ${y - 2.6}Z`)]), ["d", d("M4 97 C22 68 52 36 92 8 C56 40 28 70 9 98Z")]] },
  cup: { focus: [[44, 44], [80, 50]], pin: [90, 48], parts: [["d", ring(77, 50, 15, 8.6)], ["a", d("M14 34 H78 C78 66 70 82 58 86 H34 C22 82 14 66 14 34Z")], ["b", d("M14.4 40 H77.6 C77 48 76 54 74.6 59 H17.4 C16 54 15 48 14.4 40Z")], ["c", disc(46, 34, 32, 6.6)], ["d", disc(46, 35, 28, 4.8)], ["e", box(10, 89, 72, 5, 2.5)], ...[34, 46, 58].map((x) => ["c", d(`M${x} 24 C${x - 6} 18 ${x + 6} 13 ${x} 5 C${x + 9} 13 ${x - 2} 18 ${x + 3} 24Z`)])] },
  book: { focus: [[30, 40], [70, 56]], pin: [91, 40], parts: [["d", d("M4 24 L50 33 L96 24 V80 L50 90 L4 80Z")], ["c", d("M9 18 C24 16 40 20 50 28 V82 C40 74 24 71 9 73Z")], ["c", d("M91 18 C76 16 60 20 50 28 V82 C60 74 76 71 91 73Z")], ...[30, 38, 46, 54, 62].flatMap((y) => [["b", d(`M15 ${y - 3} C26 ${y - 4} 36 ${y - 1} 44 ${y + 4} V${y + 6} C36 ${y + 1} 26 ${y - 2} 15 ${y - 1}Z`)]]), ["a", d("M58 28 C66 23 76 22 85 23 V46 C76 45 66 46 58 51Z")], ["b", d("M58 60 C66 55.6 76 54.6 85 55 V57 C76 56.6 66 57.6 58 62Z")], ["b", d("M58 67 C66 62.6 76 61.6 85 62 V64 C76 63.6 66 64.6 58 69Z")], ["e", d("M50 28 L55 25.4 V60 L52.5 56 L50 61Z")]] },
  key: { focus: [[32, 34], [76, 76]], pin: [52, 22], parts: [["a", ring(32, 34, 25, 11)], ["b", ring(32, 34, 20, 14)], ["a", d("M46 52 L52 46 L92 86 L86 92 L78 84 L72 90 L65 83 L71 77 L67 73 L61 79 L55 73 L61 67Z")], ["c", d("M50 50 L52 48 L88 84 L86 86Z")]] },
  globe: { focus: [[38, 34], [66, 60]], pin: [83, 26], parts: [["a", disc(50, 46, 38)], ["b", d("M22 26 C30 18 42 18 48 24 C52 30 44 34 46 40 C48 48 40 54 34 54 C28 52 30 44 24 42 C18 40 17 32 22 26Z")], ["b", d("M58 46 C66 40 78 44 84 50 C82 62 74 74 64 78 C58 74 62 66 57 62 C52 58 53 50 58 46Z")], ["b", d("M56 14 C64 14 72 20 76 26 C70 32 62 30 58 25 C54 21 53 16 56 14Z")], ["c", d("M12 46 H88 V47.6 H12Z")], ["d", d("M46 84 H54 L56 90 H70 C71 90 72 96 72 96 H28 C28 96 29 90 30 90 H44Z")], ["e", d("M83 12 C98 30 98 64 80 80 L77.4 77.4 C92.6 62 92.6 32 80.4 14.6Z")]] },
  parcel: { focus: [[40, 50], [70, 34]], pin: [84, 40], parts: [["a", poly([50, 8], [92, 28], [50, 48], [8, 28])], ["b", poly([8, 28], [50, 48], [50, 96], [8, 74])], ["a", poly([92, 28], [50, 48], [50, 96], [92, 74])], ["c", poly([25, 20], [34, 15.8], [76, 35.6], [67, 40])], ["c", poly([67, 40], [76, 35.6], [76, 52], [67, 56.6])], ["d", poly([14, 58], [32, 67], [32, 78], [14, 69])], ["c", poly([17, 62.4], [28, 67.9], [28, 69.6], [17, 64.1])], ["c", poly([17, 66], [24, 69.5], [24, 71.2], [17, 67.7])]] },
  lock: { focus: [[50, 64], [50, 24]], pin: [80, 56], parts: [["d", d("M26 46 V32 C26 16 36 6 50 6 C64 6 74 16 74 32 V46 H64 V32 C64 22 58 16 50 16 C42 16 36 22 36 32 V46Z")], ["a", box(16, 42, 68, 52, 9)], ["b", box(16, 80, 68, 14, 7)], ["c", box(21, 47, 58, 4, 2)], ["d", d("M50 56 A7.4 7.4 0 0 1 54.4 69.4 L56.4 81 H43.6 L45.6 69.4 A7.4 7.4 0 0 1 50 56Z")]] },
  drop: { focus: [[42, 58], [58, 34]], pin: [76, 52], parts: [["a", d("M50 4 C62 24 80 42 80 62 C80 82 66 96 50 96 C34 96 20 82 20 62 C20 42 38 24 50 4Z")], ["b", d("M50 96 C34 96 20 82 20 62 C20 58 20.6 54.6 21.8 51 C34 62 60 46 79 56 C79.6 58 80 60 80 62 C80 82 66 96 50 96Z")], ["c", d("M32 60 C31 72 37 80 45 83 C34 86 24 74 27 60 C28 56 32 56 32 60Z")], ["c", disc(60, 34, 3)]] },
  bolt: { focus: [[52, 30], [46, 66]], pin: [76, 44], parts: [["b", d("M62 6 L22 56 H46 L36 96 L84 40 H56 L70 6Z")], ["a", d("M56 4 L16 54 H40 L30 94 L78 38 H50 L64 4Z")], ["c", d("M52.6 9 L25 47 L30 47 L58 9Z")]] },
  camera: { focus: [[50, 56], [76, 32]], pin: [90, 40], parts: [["d", d("M32 18 H58 L64 28 H26Z")], ["a", box(6, 26, 88, 58, 8)], ["b", box(6, 40, 88, 30, 0)], ["d", disc(48, 55, 25)], ["c", disc(48, 55, 21)], ["d", disc(48, 55, 17)], ["e", disc(48, 55, 10)], ["c", disc(43, 49, 4, 3)], ["c", box(74, 31, 13, 6, 2)], ["e", disc(15, 33, 3)]] },
  rocket: { focus: [[50, 38], [50, 84]], pin: [70, 40], parts: [["e", d("M40 78 H60 C60 88 54 92 50 99 C46 92 40 88 40 78Z")], ["c", d("M45 78 H55 C55 84 52 86 50 91 C48 86 45 84 45 78Z")], ["b", d("M33 50 C20 58 16 70 18 84 L36 74Z")], ["b", d("M67 50 C80 58 84 70 82 84 L64 74Z")], ["a", d("M50 2 C68 16 72 44 64 74 H36 C28 44 32 16 50 2Z")], ["d", d("M50 2 C57 7.4 62 14.6 65 23 H35 C38 14.6 43 7.4 50 2Z")], ["c", disc(50, 40, 10)], ["d", disc(50, 40, 7)], ["d", box(38, 73, 24, 5, 2)]] },
};

// family: flat | dots | soft | metal | glow | line. `size` is the drawn width in pixels; centre at (0, 0).
export function drawObject(g, name, size, family, colours) {
  const object = OBJECTS[name];
  if (!object) throw new Error(`unknown object "${name}"`);
  const { a, b, c, d: dark, e, ground, line = dark } = colours, tint = { a, b, c, d: dark, e };
  g.save();
  g.translate(-size / 2, -size / 2); g.scale(size / 100, size / 100);
  g.lineJoin = "round"; g.lineCap = "round";
  for (const [index, [material, shape]] of object.parts.entries()) {
    const colour = tint[material];
    if (family === "line") {
      g.fillStyle = material === "a" ? a : ground; g.fill(shape, "nonzero");
      g.strokeStyle = line; g.lineWidth = 0.7; g.stroke(shape); continue;
    }
    if (family === "glow") {
      g.fillStyle = mix(ground, colour, material === "a" ? 0.22 : 0.1); g.fill(shape);
      const edge = material === "d" ? mix(a, ground, 0.35) : colour;
      for (const [w, alpha] of [[4.2, 0.1], [2.2, 0.2], [0.75, 1]]) { g.strokeStyle = rgba(edge, alpha); g.lineWidth = w; g.stroke(shape); }
      continue;
    }
    let fill = colour;
    if (family === "metal") {
      const m = g.createLinearGradient(10, 0, 90, 100), lift = material === "d" ? 0.12 : 0.55;
      for (const [at, k] of [[0, 0.1], [0.22, lift], [0.38, 0], [0.55, -0.35], [0.7, 0.08], [0.82, lift * 0.8], [1, -0.4]])
        m.addColorStop(at, k >= 0 ? mix(colour, "#fff6dc", k) : mix(colour, "#000000", -k));
      fill = m;
    } else if (family === "soft") {
      const m = g.createRadialGradient(34, 22, 4, 48, 50, 78);
      m.addColorStop(0, mix(colour, "#ffffff", luminance(colour) > 0.75 ? 0.6 : 0.34)); m.addColorStop(0.45, colour); m.addColorStop(1, mix(colour, "#20103a", 0.4));
      fill = m;
    }
    g.fillStyle = fill; g.fill(shape);
    if (family === "soft" || family === "metal") {   // a lit upper edge and a shaded lower one, inside the part
      g.save(); g.clip(shape);
      g.lineWidth = 2.2; g.strokeStyle = "rgba(255,255,255,0.34)"; g.translate(0.7, 0.9); g.stroke(shape);
      g.strokeStyle = "rgba(20,8,40,0.2)"; g.translate(-1.5, -1.9); g.stroke(shape); g.restore();
    }
    if (family === "dots" && material !== "c" && index < 12) {   // a halftone screen on the shaded side
      g.save(); g.clip(shape); g.fillStyle = rgba(dark, 0.62);
      for (let row = 0, y = 0; y < 100; y += 1.9, row++) for (let x = (row % 2) * 0.95; x < 100; x += 1.9) {
        const r = 0.98 * Math.min(1, Math.max(0, (x + y * 1.15 - 96) / 88)); if (r > 0.12) { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); }
      }
      g.restore(); g.strokeStyle = dark; g.lineWidth = 1.1; g.stroke(shape);
    }
  }
  g.restore();
}
