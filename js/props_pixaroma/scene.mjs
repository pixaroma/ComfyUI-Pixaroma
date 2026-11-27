// Props Pixaroma - SEVERAL PROPS ON ONE FLOOR without running into each other (the user 11-27: "make several products
// work, add them without them crashing when they are not alone").
//
// Each object's FOOTPRINT is the convex hull of its points seen from above (world x / z, after its turn, size and
// place). Two footprints overlap when no separating axis exists (SAT on convex polygons); the minimum push that
// separates them is the smallest overlap over every edge normal. Adding an object puts it to the right of the scene,
// a moved / turned / resized object is pushed out of the others along that minimum push, a few rounds, so it slides
// round them instead of going through.
import { THREE, LIB, buildScene, propValues } from "./engine.mjs";

const GAP = 0.04;   // metres kept between two props

/** The 2D convex hull (monotone chain) of points [[x, z], ...], counter-clockwise. */
function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

const _localHull = new Map();
/** An object's footprint in its OWN space (before place / turn / size), cached by prop + values. */
function localHull(o, mine) {
  const P = propValues(o, mine), key = o.id + JSON.stringify(P);
  if (_localHull.has(key)) return _localHull.get(key);
  const sc = buildScene({ objects: [{ ...o, x: 0, z: 0, turn: 0, scale: 1, y: 0 }] }, mine);
  const pts = [];
  for (let i = 0; i < sc.pts.length; i += 3) pts.push([sc.pts[i], sc.pts[i + 2]]);
  sc.root.traverse((m) => m.geometry?.dispose());
  const h = hull(pts);
  _localHull.set(key, h);
  if (_localHull.size > 120) _localHull.delete(_localHull.keys().next().value);
  return h;
}
/** The footprint in the world: turned, sized, placed. */
export function footprint(o, mine) {
  const a = (o.turn || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), k = o.scale || 1;
  // three.js turns +y counter-clockwise seen from above: x' = x c + z s, z' = -x s + z c
  return localHull(o, mine).map(([x, z]) => [o.x + k * (x * c + z * s), o.z + k * (-x * s + z * c)]);
}

/** How wide a footprint is (its longest side across). */
function span(F) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of F) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return Math.max(x1 - x0, z1 - z0);
}
/** The smallest push [dx, dz] that moves polygon A out of polygon B (plus the gap), or null when they are apart. The
 *  gap is 4 cm, or less between small things (two gems 2 cm wide sit 5 mm apart). */
function push(A, B, gap = Math.min(GAP, 0.25 * Math.min(span(A), span(B)))) {
  let best = Infinity, axis = null;
  for (const poly of [A, B]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      let nx = q[1] - p[1], nz = -(q[0] - p[0]);
      const L = Math.hypot(nx, nz); if (L < 1e-9) continue;
      nx /= L; nz /= L;
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const v of A) { const d = v[0] * nx + v[1] * nz; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
      for (const v of B) { const d = v[0] * nx + v[1] * nz; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
      // the distance to get CLEAR (not the overlap's width: when one footprint holds the other, that is only the small
      // one's width, and a boat dragged onto a gem stayed on it after 12 rounds - review 2026-11-27)
      const o = Math.min(a1 - b0, b1 - a0) + gap;
      // a separating axis (with the gap): apart. 0.2 mm of slack: a push lands EXACTLY on the gap, and float error or
      // settleObject's 0.1 mm rounding left an overlap of ~1e-17 that pushed by nothing for 12 rounds
      if (o <= 2e-4) return null;
      if (o < best) { best = o; axis = [nx, nz, (a0 + a1) / 2 < (b0 + b1) / 2 ? -1 : 1]; }
    }
  }
  return axis ? [axis[0] * axis[2] * best, axis[1] * axis[2] * best] : null;
}

/** Push object `i` of a state out of every other one (in place); true when it moved. */
export function settleObject(st, i, mine) {
  if (st.objects.length < 2) return false;
  const o = st.objects[i];
  let moved = false;
  for (let round = 0; round < 12; round++) {
    const A = footprint(o, mine);
    let any = false;
    for (let j = 0; j < st.objects.length; j++) {
      if (j === i) continue;
      const B = footprint(st.objects[j], mine);
      const d = push(A, B);
      if (d) { o.x = Math.round((o.x + d[0]) * 1e4) / 1e4; o.z = Math.round((o.z + d[1]) * 1e4) / 1e4; any = moved = true; break; }
    }
    if (!any) break;
  }
  return moved;
}

/** True when any two objects' footprints overlap (a check for tests). */
export function anyOverlap(st, mine) {
  const F = st.objects.map((o) => footprint(o, mine));
  for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) if (push(F[i], F[j])) return [i, j];
  return null;
}

/** A new object beside the scene: a copy of the selected one, to the right of everything, then settled. */
export function addObject(st0, mine) {
  const st = JSON.parse(JSON.stringify(st0)), src = st.objects[st.sel] || st.objects[0];
  let maxX = -Infinity, cz = 0;
  for (const o of st.objects) { const F = footprint(o, mine); for (const [x] of F) maxX = Math.max(maxX, x); cz += o.z; }
  cz /= st.objects.length;
  const nu = { ...JSON.parse(JSON.stringify(src)), turn: 0, z: cz, y: 0 };
  const F = localHull(nu, mine).map(([x]) => x * (nu.scale || 1));
  const minLocal = Math.min(...F);
  nu.x = Math.round((maxX + GAP * 2 - minLocal) * 1e4) / 1e4;
  st.objects.push(nu);
  st.sel = st.objects.length - 1;
  settleObject(st, st.sel, mine);
  return st;
}

/** Which object a screen point hits (a ray through the built scene), or -1. ndc = [-1..1, -1..1]. */
export function pickObject(sc, camera, ndc) {
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(ndc[0], ndc[1]), camera);
  const hits = ray.intersectObjects(sc.root.children, true);
  for (const h of hits) {
    let o = h.object;
    while (o && o.userData.pixObj === undefined) o = o.parent;
    if (o) return o.userData.pixObj;
  }
  return -1;
}
/** Where a screen point meets the floor (y = 0), or null (looking up past the horizon). */
export function floorPoint(camera, ndc) {
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(ndc[0], ndc[1]), camera);
  const p = new THREE.Vector3();
  return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p) ? p : null;
}

void LIB;
