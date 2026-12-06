// The "building" chapter of honeybee-nest in 3D: a tree trunk cut open to its
// hollow, where five parallel combs grow down from the ceiling. Every cell is a
// six-sided wax tube tilted up about 13 degrees; fresh cells at the rim are white
// and shallow, older ones deeper and yellower. Festoons (chains of linked bees)
// hang between the combs and grow longer with them; builders work along the rims.
//
// Stylised, not a measured model: cell size, comb spacing (about 35 mm centre to
// centre, 25 mm thick), bee length and cavity size keep their real proportions to
// one another, but the nest is small and the counts are illustrative.
//
// createNest({ width, height, seed }) returns { render(t, len) -> canvas, shotStart(i, len),
// project(name) }: render draws the chapter (len seconds long) at local time t, in three
// shots with short dissolves, into a transparent canvas; project gives the design-space
// point (0..1080, 0..1920) of a named anchor ("festoon", "rim") as last rendered.
import * as THREE from "three";

const COMB_SPACING = 6.75;   // 35 mm between comb centres, in cell units (r = 0.6 ~ 5.4 mm across)
const R = 0.6, DEPTH = 2.2, TILT = 13 * Math.PI / 180;
const CAVITY = 17.5, TRUNK = 21.5, FLOOR = -46;
const OPEN = 45 * Math.PI / 180, OPEN_HALF = 78 * Math.PI / 180;   // the cut, centred on 45 degrees azimuth
const COMBS = [   // x, the most it grows (width, length), when it starts and how fast
  { x: -2 * COMB_SPACING, w: 17, l: 21, delay: 0.25, rate: 0.85 },
  { x: -COMB_SPACING, w: 25, l: 29, delay: 0.1, rate: 0.95 },
  { x: 0, w: 28, l: 33, delay: 0, rate: 1 },
  { x: COMB_SPACING, w: 25, l: 30, delay: 0.08, rate: 0.95 },
  { x: 2 * COMB_SPACING, w: 18, l: 22, delay: 0.2, rate: 0.85 },
];
const WAX_NEW = new THREE.Color("#FFFFFF"), WAX_OLD = new THREE.Color("#E9BE4E"), WAX_AGED = new THREE.Color("#D99A2B");

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const io = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
function rng(seed) {   // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---- geometry helpers --------------------------------------------------------------
// One wax cell along +z: six outer and six inner walls, a lip at the mouth (z = 1) and
// a dark base. Vertex colours shade the inside darker toward the base.
function cellGeometry() {
  const pos = [], nor = [], col = [];
  const ri = 0.84, corner = (i, r) => { const a = Math.PI / 6 + i * Math.PI / 3; return [r * Math.cos(a), r * Math.sin(a)]; };
  const tri = (a, b, c, n, ca, cb, cc) => { pos.push(...a, ...b, ...c); for (let k = 0; k < 3; k++) nor.push(...n); col.push(ca, ca, ca, cb, cb, cb, cc, cc, cc); };
  for (let i = 0; i < 6; i++) {
    const [ox0, oy0] = corner(i, 1), [ox1, oy1] = corner(i + 1, 1), [ix0, iy0] = corner(i, ri), [ix1, iy1] = corner(i + 1, ri);
    const mid = Math.PI / 6 + (i + 0.5) * Math.PI / 3, n = [Math.cos(mid), Math.sin(mid), 0], m = [-n[0], -n[1], 0];
    tri([ox0, oy0, 0], [ox1, oy1, 0], [ox1, oy1, 1], n, 0.8, 0.8, 1);   // outer wall
    tri([ox0, oy0, 0], [ox1, oy1, 1], [ox0, oy0, 1], n, 0.8, 1, 1);
    tri([ix0, iy0, 0], [ix1, iy1, 1], [ix1, iy1, 0], m, 0.42, 0.98, 0.42);   // inner wall, darker deep down
    tri([ix0, iy0, 0], [ix0, iy0, 1], [ix1, iy1, 1], m, 0.42, 0.98, 0.98);
    tri([ox0, oy0, 1], [ox1, oy1, 1], [ix1, iy1, 1], [0, 0, 1], 1.08, 1.08, 1.08);   // the lip
    tri([ox0, oy0, 1], [ix1, iy1, 1], [ix0, iy0, 1], [0, 0, 1], 1.08, 1.08, 1.08);
    tri([0, 0, 0.03], [ix0, iy0, 0.03], [ix1, iy1, 0.03], [0, 0, 1], 0.36, 0.42, 0.42);   // the base
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}
// Merge non-indexed geometries, each painted with a colour function of its local position.
function merged(parts) {
  const pos = [], nor = [], col = [];
  for (const { geo, matrix, paint } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(matrix);
    const p = g.attributes.position, n = g.attributes.normal, c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i));
      paint(c, p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const M = (x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const solid = (hex) => { const c = new THREE.Color(hex); return (out) => out.copy(c); };

// A worker: forward +x, back +y; about 2.5 units long once scaled by 1.3.
function beeGeometry() {
  const yellow = new THREE.Color("#F2B320"), dark = new THREE.Color("#2A1B0C"), fuzz = new THREE.Color("#B98A3E");
  const stripes = (out, x) => {   // bands along the abdomen, dark tip
    const u = (x + 1.17) / 1.24;
    out.copy(u < 0.14 || (u > 0.3 && u < 0.42) || (u > 0.58 && u < 0.7) ? dark : yellow);
  };
  const legs = [];
  for (const side of [-1, 1]) for (const [x, sw] of [[0.28, 0.5], [0.1, 0.1], [-0.08, -0.35]]) {
    legs.push({ geo: new THREE.CylinderGeometry(0.035, 0.03, 0.7, 5), matrix: M(x + sw * 0.25, -0.38, side * 0.32, 1, 1, 1, side * 0.9, 0, -sw * 0.6), paint: solid("#3A2614") });
  }
  return merged([
    { geo: new THREE.SphereGeometry(1, 18, 12), matrix: M(-0.55, 0, 0, 0.62, 0.42, 0.44), paint: stripes },
    { geo: new THREE.SphereGeometry(1, 14, 10), matrix: M(0.12, 0.02, 0, 0.36, 0.34, 0.36), paint: (o) => o.copy(fuzz) },
    { geo: new THREE.SphereGeometry(1, 12, 10), matrix: M(0.54, 0, 0, 0.2, 0.26, 0.3), paint: (o) => o.copy(dark) },
    { geo: new THREE.CylinderGeometry(0.025, 0.025, 0.5, 4), matrix: M(0.8, 0.22, 0.12, 1, 1, 1, 0.4, 0, -0.8), paint: (o) => o.copy(dark) },
    { geo: new THREE.CylinderGeometry(0.025, 0.025, 0.5, 4), matrix: M(0.8, 0.22, -0.12, 1, 1, 1, -0.4, 0, -0.8), paint: (o) => o.copy(dark) },
    ...legs,
  ]);
}
function wingGeometry() {   // one wing, root at the origin, reaching along +z
  const g = new THREE.CircleGeometry(1, 20);
  g.applyMatrix4(M(-0.25, 0, 0.36, 0.5, 0.34, 1, 0, 0, 0));
  g.rotateX(-Math.PI / 2);
  return g;
}

// ---- textures ------------------------------------------------------------------------
function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
function barkTexture(r) {
  const tex = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#6E4A2B"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      g.strokeStyle = i % 3 ? "#4C311B" : "#83593A"; g.lineWidth = 4 + r() * 9;
      const x = r() * w; g.beginPath(); g.moveTo(x, 0);
      for (let y = 0; y <= h; y += 32) g.lineTo(x + Math.sin(y * 0.05 + i) * 6, y);
      g.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(6, 4);
  return tex;
}
function ringTexture(r) {   // the cut end of the trunk: rings, bark round the edge
  return canvasTexture(1024, 1024, (g, w) => {
    const c = w / 2;
    g.fillStyle = "#4C311B"; g.beginPath(); g.arc(c, c, c, 0, Math.PI * 2); g.fill();
    const wood = c * (CAVITY + 0.6 * (TRUNK - CAVITY)) / TRUNK;
    g.fillStyle = "#E2B57C"; g.beginPath(); g.arc(c, c, wood + 8, 0, Math.PI * 2); g.fill();
    for (let k = 0; k < 34; k++) {
      g.strokeStyle = `rgba(150,96,48,${0.25 + r() * 0.3})`; g.lineWidth = 2 + r() * 3;
      g.beginPath(); g.arc(c + (r() - 0.5) * 6, c + (r() - 0.5) * 6, (k + 1) * wood / 34, 0, Math.PI * 2); g.stroke();
    }
  });
}
function grainTexture(r, base, line) {   // the cut faces of the wall: straight grain
  const tex = canvasTexture(256, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 22; i++) {
      g.strokeStyle = line; g.globalAlpha = 0.25 + r() * 0.35; g.lineWidth = 2 + r() * 3;
      const x = r() * w; g.beginPath(); g.moveTo(x, 0);
      for (let y = 0; y <= h; y += 32) g.lineTo(x + Math.sin(y * 0.03 + i) * 4, y);
      g.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// ---- the nest --------------------------------------------------------------------------
export function createNest({ width, height, seed = 1 }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(width, height, false); renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1080 / 1920, 1, 600);
  // Push the picture down the frame so the ceiling clears the captions.
  camera.setViewOffset(1080, 1920, 0, -260, 1080, 1920);
  const r = rng(seed * 7919 + 77);

  scene.add(new THREE.HemisphereLight("#FFF1D6", "#4A2E18", 0.95));
  const key = new THREE.DirectionalLight("#FFE6B8", 1.9); key.position.set(80, 70, 30); scene.add(key);
  const fill = new THREE.PointLight("#FFB347", 120, 90, 1.2); fill.position.set(30, -26, 26); scene.add(fill);

  // The trunk: whole above and below the hollow, cut open across it.
  const bark = new THREE.MeshLambertMaterial({ map: barkTexture(r) });
  const theta0 = OPEN + OPEN_HALF, thetaLen = Math.PI * 2 - 2 * OPEN_HALF;
  const add = (geo, mat, at = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...at); scene.add(m); return m; };
  add(new THREE.CylinderGeometry(TRUNK, TRUNK, 80, 64, 1, true), bark, [0, 40, 0]);
  add(new THREE.CylinderGeometry(TRUNK, TRUNK * 1.04, 80, 64, 1, true), bark, [0, FLOOR - 40, 0]);
  add(new THREE.CylinderGeometry(TRUNK, TRUNK, -FLOOR, 64, 1, true, theta0, thetaLen), bark, [0, FLOOR / 2, 0]);
  const cavityTex = grainTexture(r, "#3A2412", "#1E1208"); cavityTex.repeat.set(5, 2);
  add(new THREE.CylinderGeometry(CAVITY, CAVITY, -FLOOR, 64, 1, true, theta0, thetaLen),
    new THREE.MeshLambertMaterial({ map: cavityTex, side: THREE.BackSide }), [0, FLOOR / 2, 0]);
  const rings = ringTexture(r);
  const ceiling = add(new THREE.CircleGeometry(TRUNK, 64), new THREE.MeshLambertMaterial({ map: rings }));
  ceiling.rotation.x = Math.PI / 2;
  const floor = add(new THREE.CircleGeometry(TRUNK, 64), new THREE.MeshLambertMaterial({ map: rings }), [0, FLOOR, 0]);
  floor.rotation.x = -Math.PI / 2;
  const cutTex = grainTexture(r, "#E2B57C", "#9A6838");
  for (const side of [-1, 1]) {   // the two cut faces through the wall
    const a = OPEN + side * OPEN_HALF, face = new THREE.PlaneGeometry(TRUNK - CAVITY, -FLOOR);
    face.translate((TRUNK + CAVITY) / 2, FLOOR / 2, 0);
    const mesh = add(face, new THREE.MeshLambertMaterial({ map: cutTex, side: THREE.DoubleSide }));
    mesh.rotation.y = a - Math.PI / 2;
  }
  // Combs: one instanced mesh of cells per face.
  const cellGeo = cellGeometry();
  const waxMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, side: THREE.DoubleSide });
  const honeyMat = new THREE.MeshStandardMaterial({ color: "#F0A202", roughness: 0.18, metalness: 0, emissive: "#7A3A00", emissiveIntensity: 0.35 });
  const discGeo = new THREE.CircleGeometry(0.84, 6); discGeo.rotateZ(Math.PI / 6);
  const combs = COMBS.map((cb) => {
    const cells = [];
    const half = cb.w / 2, w = Math.sqrt(3) * R;
    for (let row = 0, y = -R * 0.9; y > -cb.l - 2; row++, y -= 1.5 * R)
      for (let z = -half + (row % 2 ? w / 2 : 0); z <= half; z += w) cells.push({ z, y, jitter: r() });
    const faces = [1, -1].map((side) => {
      const mesh = new THREE.InstancedMesh(cellGeo, waxMat, cells.length);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cells.length * 3), 3);
      mesh.frustumCulled = false; scene.add(mesh);
      return { side, mesh };
    });
    const honey = new THREE.InstancedMesh(discGeo, honeyMat, cells.length);
    honey.frustumCulled = false; scene.add(honey);
    return { ...cb, cells, faces, honey };
  });
  const growth = (cb, p) => clamp((p - cb.delay) / (1 - cb.delay)) * cb.rate;
  // The comb's outline at growth g: a flat top on the ceiling, rounded tongue below.
  const shape = (cb, g, z, y) => {
    const len = 2.5 + (cb.l - 2.5) * g, wid = cb.w * Math.min(1, 0.32 + 0.9 * g) / 2;
    return Math.pow(Math.abs(z) / wid, 2.4) + Math.pow(-y / len, 2);
  };
  const dummy = new THREE.Object3D(), colour = new THREE.Color();
  function updateCombs(p, t) {
    for (const cb of combs) {
      const g = growth(cb, p);
      let honeyCount = 0;
      for (const face of cb.faces) {
        let n = 0;
        for (const c of cb.cells) {
          const d = shape(cb, g, c.z, c.y);
          if (d >= 1) continue;
          const e = 1 - d;   // 0 at the rim, 1 at the oldest middle
          const drawn = clamp(e / 0.16 + c.jitter * 0.15);
          dummy.position.set(cb.x + face.side * 0.06, c.y, c.z);
          dummy.rotation.set(0, face.side > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
          dummy.rotateX(-TILT);
          dummy.scale.set(R, R, DEPTH * (0.12 + 0.88 * drawn));
          dummy.updateMatrix();
          face.mesh.setMatrixAt(n, dummy.matrix);
          const age = clamp((-c.y) < 4 ? e * 1.4 : e * 1.1);
          colour.copy(WAX_NEW).lerp(WAX_OLD, clamp((age - 0.04) / 0.4)).lerp(WAX_AGED, clamp((age - 0.5) / 0.5) * 0.7);
          face.mesh.setColorAt(n, colour);
          n++;
          if (face.side > 0 && e > 0.45 && -c.y < cb.l * 0.38 && c.jitter < clamp((e - 0.45) * 3)) {   // nectar in the oldest, upper cells
            const fill = DEPTH * 0.55;
            dummy.translateZ(fill); dummy.scale.set(R, R, 1); dummy.updateMatrix();
            cb.honey.setMatrixAt(honeyCount++, dummy.matrix);
          }
        }
        face.mesh.count = n;
        face.mesh.instanceMatrix.needsUpdate = true;
        if (face.mesh.instanceColor) face.mesh.instanceColor.needsUpdate = true;
      }
      cb.honey.count = honeyCount; cb.honey.instanceMatrix.needsUpdate = true;
    }
  }

  // Bees: bodies and wings are instanced.
  const BEES = 160, beeScale = 1.3;
  const bodies = new THREE.InstancedMesh(beeGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), BEES);
  const wings = new THREE.InstancedMesh(wingGeometry(), new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }), BEES * 2);
  bodies.frustumCulled = wings.frustumCulled = false;
  bodies.instanceMatrix.setUsage(THREE.DynamicDrawUsage); wings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(bodies, wings);
  const bm = new THREE.Matrix4(), wm = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(beeScale, beeScale, beeScale);
  let beeCount = 0;
  // Place a bee at pos, facing `forward`, back toward `up`; wings folded (0) or beating (1).
  const basis = new THREE.Matrix4(), xa = new THREE.Vector3(), ya = new THREE.Vector3(), za = new THREE.Vector3();
  function placeBee(pos, forward, up, t, flap = 0, phase = 0) {
    if (beeCount >= BEES) return;
    xa.copy(forward).normalize(); za.crossVectors(xa, up).normalize(); ya.crossVectors(za, xa);
    basis.makeBasis(xa, ya, za); q.setFromRotationMatrix(basis);
    bm.compose(pos, q, s);
    bodies.setMatrixAt(beeCount, bm);
    for (const side of [-1, 1]) {
      const open = flap > 0 ? 0.25 + 0.75 * Math.abs(Math.sin(t * 38 + phase)) : 0;
      const spread = flap > 0 ? side * (0.2 + 0.9 * open) : side * 0.12;
      wm.compose(v.set(0.05, 0.3, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(spread * (flap > 0 ? 1 : 0.2), side * (flap > 0 ? 0.2 : -1.25), 0)), new THREE.Vector3(1, 1, side));
      wings.setMatrixAt(beeCount * 2 + (side > 0 ? 1 : 0), new THREE.Matrix4().multiplyMatrices(bm, wm));
    }
    beeCount++;
  }

  // Festoons: chains hang between the combs and in front, swaying, and lengthen as the combs grow.
  const CHAINS = [
    { x: COMB_SPACING * 0.5, z: 6.5, ph: 0 }, { x: COMB_SPACING * 1.5, z: -3, ph: 1.1 }, { x: COMB_SPACING * 1.5, z: 4.5, ph: 2.3 },
    { x: -COMB_SPACING * 0.5, z: -5, ph: 0.6 }, { x: COMB_SPACING * 2.5, z: 1.5, ph: 1.7 }, { x: COMB_SPACING * 0.5, z: -7.5, ph: 2.8 },
  ];
  const LINK = 2.1;
  const anchors = { festoon: new THREE.Vector3(), rim: new THREE.Vector3() };
  function updateBees(p, t) {
    beeCount = 0;
    CHAINS.forEach((ch, k) => {
      const comb = combs[2 + Math.round(ch.x / COMB_SPACING - 0.5)] ?? combs[4];
      const len = 2.5 + (comb.l - 2.5) * growth(comb, p) + 3;
      const n = Math.max(2, Math.floor(len / LINK));
      const pos = new THREE.Vector3(ch.x, -0.6, ch.z);
      for (let i = 0; i < n; i++) {
        const swing = Math.sin(t * 1.3 + ch.ph) * 0.05 + Math.sin(t * 2.1 + ch.ph * 2 + i * 0.5) * 0.04;
        const down = new THREE.Vector3(Math.sin(swing) * 0.5, -Math.cos(swing), Math.sin(swing));
        const next = pos.clone().addScaledVector(down, LINK);
        const centre = pos.clone().lerp(next, 0.5);
        placeBee(centre, down.clone().negate(), new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), k * 1.3 + i * 0.7), t);
        if (k === 4 && i === Math.floor(n * 0.6)) anchors.festoon.copy(centre);
        pos.copy(next);
      }
    });
    combs.forEach((cb, k) => {   // builders along each rim, heads to the edge, on the side facing us
      const g = growth(cb, p), len = 2.5 + (cb.l - 2.5) * g, wid = cb.w * Math.min(1, 0.32 + 0.9 * g) / 2;
      const count = k === 4 ? 12 : 7;
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) / count * 2 - 1 + Math.sin(t * 0.7 + i * 1.9 + k) * 0.03;
        const z = u * wid * 0.92, y = -len * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u * 0.92), 2.4)), 0.5) + 1.3;
        const out = new THREE.Vector3(0, -1, z / Math.max(1, wid) * 1.4).normalize();
        const jig = Math.sin(t * 6 + i * 2.3 + k) * 0.15;
        placeBee(new THREE.Vector3(cb.x + DEPTH + 0.7, y + jig, z), out, new THREE.Vector3(1, 0, 0), t);
        if (k === 4 && i === 7) anchors.rim.set(cb.x + DEPTH, y - 1.2, z);
      }
      const rr = rng(seed * 31 + k * 101);
      for (let i = 0; i < 6; i++) {   // and a few walking on the older comb
        const z = (rr() - 0.5) * wid * 1.2, y = -len * (0.2 + rr() * 0.45);
        if (shape(cb, g, z, y) > 0.7) continue;
        const a = rr() * Math.PI * 2 + Math.sin(t * 0.6 + i) * 0.5;
        placeBee(new THREE.Vector3(cb.x + DEPTH + 0.7, y + Math.sin(t * 0.5 + i) * 0.4, z + Math.cos(t * 0.4 + i) * 0.4), new THREE.Vector3(0, Math.sin(a), Math.cos(a)), new THREE.Vector3(1, 0, 0), t);
      }
    });
    for (let i = 0; i < 4; i++) {   // a few flying in through the cut
      const a = t * (0.5 + i * 0.12) + i * 1.6, rad = 22 + i * 3;
      const pos = new THREE.Vector3(Math.sin(OPEN + Math.sin(a) * 0.5) * rad, -14 - i * 5 + Math.sin(a * 1.7) * 3, Math.cos(OPEN + Math.sin(a) * 0.5) * rad);
      const vel = new THREE.Vector3(Math.cos(OPEN + Math.sin(a) * 0.5) * Math.cos(a), Math.cos(a * 1.7) * 0.4, -Math.sin(OPEN + Math.sin(a) * 0.5) * Math.cos(a));
      placeBee(pos, vel.lengthSq() > 1e-4 ? vel : new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), t, 1, i);
    }
    bodies.count = beeCount; wings.count = beeCount * 2;
    bodies.instanceMatrix.needsUpdate = true; wings.instanceMatrix.needsUpdate = true;
  }

  // Three shots, as fractions of the chapter: wide on the cut-open trunk, swinging
  // round; low at the cut, looking down a gap between combs where festoons hang; then
  // close beside the front comb, tracking along its growing white rim.
  const frontComb = combs[4];
  const rimY = (cb, p) => -(2.5 + (cb.l - 2.5) * growth(cb, p));
  const SHOTS = [
    (m) => {   // wide
      const az = OPEN + (-0.32 + 0.22 * m), dist = 195 - 30 * m;
      return { fov: 32, pos: [Math.sin(az) * dist, -12 - 4 * m, Math.cos(az) * dist], target: [1 + 2 * m, -20, 0] };
    },
    (m) => {   // from the cut, low, looking straight down a gap between two combs
      const x = COMB_SPACING * 0.5;
      return { fov: 38, pos: [x + 2 - 3 * m, -40 + 6 * m, 82 - 16 * m], target: [x - 0.5, -17, -4] };
    },
    (m, p) => {   // close on the front comb's rim, tracking along it
      const y = rimY(frontComb, p);
      return { fov: 34, pos: [frontComb.x + 44, y + 7, -3 + 12 * m], target: [frontComb.x, y + 1, -2 + 4 * m] };
    },
  ];
  const CUTS = [0, 0.385, 0.69];   // shot starts, as fractions of the chapter
  const XFADE = 0.35;
  function aim(shot, m, p) {
    const v = SHOTS[shot](clamp(m), p);
    camera.fov = v.fov; camera.updateProjectionMatrix();
    camera.position.set(...v.pos); camera.lookAt(new THREE.Vector3(...v.target));
  }
  const out = document.createElement("canvas"); out.width = width; out.height = height;
  const octx = out.getContext("2d");

  return {
    // t: seconds into the chapter; len: the chapter's length.
    render(t, len) {
      const g = clamp((t - 0.1) / (len - 0.6)), p = 0.14 + 0.86 * (1 - Math.pow(1 - g, 1.8));   // fast at first, then settling
      updateCombs(p, t); updateBees(p, t);
      let shot = 0;
      for (let i = 1; i < CUTS.length; i++) if (t >= CUTS[i] * len) shot = i;
      const start = CUTS[shot] * len;
      const local = (u) => io((t - CUTS[u] * len) / ((u + 1 < CUTS.length ? CUTS[u + 1] * len : len) - CUTS[u] * len));
      octx.clearRect(0, 0, width, height);
      const fading = shot > 0 && t - start < XFADE;
      if (fading) {   // the outgoing shot, then the new one dissolving over it
        aim(shot - 1, 1, p);
        renderer.render(scene, camera); octx.drawImage(renderer.domElement, 0, 0);
        octx.globalAlpha = io((t - start) / XFADE);
      }
      aim(shot, shot ? 0.04 + 0.96 * local(shot) : local(0), p);
      renderer.render(scene, camera); octx.drawImage(renderer.domElement, 0, 0);
      octx.globalAlpha = 1;
      return out;
    },
    shotStart(i, len) { return CUTS[i] * len; },
    project(name) {
      const pt = anchors[name].clone().project(camera);
      return [(pt.x + 1) / 2 * 1080, (1 - pt.y) / 2 * 1920];
    },
  };
}
