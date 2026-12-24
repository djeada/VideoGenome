// vg-film/camera: one deterministic camera over a flat world (MIT).
//
// A camera is { x, y, z, r }: the world point at the centre of the frame, the zoom
// (1 = world pixels are frame pixels) and the roll in radians. `path` moves it through
// timed stations; `layer` draws a plane at a depth, so near things slide and grow more
// than far ones. Everything is a function of time: no accumulated state, so any
// frame can be drawn on its own.
import { clamp, ease, lerp } from "../vg-scene/vg-scene.js";

export const rest = (W, H) => ({ x: W / 2, y: H / 2, z: 1, r: 0 });

// Zoom is interpolated by ratio, so a pull-back feels even from start to end.
export function blend(a, b, k) {
  return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: a.z * Math.pow(b.z / a.z, k), r: lerp(a.r || 0, b.r || 0, k) };
}

// stations: [{ at, x, y, z, r, move, ease }]: arrive at `at` seconds after moving for `move` seconds.
export function path(stations, t) {
  let state = stations[0];
  for (let i = 1; i < stations.length; i++) {
    const s = stations[i], move = Math.max(0.001, s.move ?? s.at - stations[i - 1].at);
    const k = clamp((t - (s.at - move)) / move);
    if (k <= 0) break;
    state = blend(state, s, (s.ease || ease.inOutCubic)(k));
  }
  return { r: 0, ...state };
}

// Where a world point lands on screen.
export function project(cam, W, H, x, y) {
  const dx = (x - cam.x) * cam.z, dy = (y - cam.y) * cam.z, c = Math.cos(cam.r), s = Math.sin(cam.r);
  return { x: W / 2 + dx * c - dy * s, y: H / 2 + dx * s + dy * c };
}

// Draw `fn` on a plane: depth 1 is the world itself, 0 is fixed to the screen, above 1 is in front.
export function layer(g, cam, W, H, depth, fn) {
  const z = Math.pow(cam.z, depth);
  g.save();
  g.translate(W / 2, H / 2);
  g.rotate(cam.r * depth);
  g.scale(z, z);
  g.translate(-W / 2 - (cam.x - W / 2) * depth, -H / 2 - (cam.y - H / 2) * depth);
  fn(g);
  g.restore();
}

// The world rectangle the camera sees, for culling and for filling edge to edge.
export function view(cam, W, H, margin = 0.1) {
  const w = (W / cam.z) * (1 + margin * 2), h = (H / cam.z) * (1 + margin * 2);
  return { x: cam.x - w / 2, y: cam.y - h / 2, w, h };
}
