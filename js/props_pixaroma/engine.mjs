// Props Pixaroma - THE ENGINE: one shared three.js renderer + stage for every Props node (Load 3D / Pose pattern,
// load-3d.md #4), the scene of a state (its objects built from the library and placed on the floor), the camera
// (fitted to the scene, stored relative to that fit), and every picture: the face, the pictures in the library and
// presets, and the five Run passes (clay image, mask, depth, normal, zones).
//
// The lights, the soft PCSS shadow, the floor, the looks and the fit are the mock-up's (props_script.js v151, where
// the user approved them); only the globals became arguments.
import { pixApiUrl } from "../shared/api_url.mjs";
import { zoneByOf } from "./state.mjs";

const VENDOR = "/pixaroma/vendor/three"; // a BARE base, wrapped at each use (hosted-urls.md #4)

export let THREE = null;
export let LIB = null;
let _ready = null;

/** Load three.js (the pack's vendored copy, shared with Load 3D) and the props library, once. */
export function loadEngine() {
  if (!_ready) {
    _ready = (async () => {
      const T = await import(pixApiUrl(VENDOR + "/three.mjs"));
      patchShadowChunk(T);
      const { makeLibrary } = await import("./library.mjs");
      THREE = T;
      LIB = makeLibrary(T);
      return LIB;
    })();
    _ready.catch((e) => { console.error("[Pixaroma.Props] the 3D engine could not load", e); _ready = null; });
  }
  return _ready;
}
export const engineReady = () => !!LIB;

// ── soft shadows that stay sharp where things touch (PCSS) ─────────────────────────────────────────────────────
// Switched on by a NEGATIVE sun shadow radius (fitShadow sets it), so the stock PCF code runs for anything else (Load
// 3D and 3D Builder share this three.js module and keep their own shadows). The user picked 4 degrees from an A/B.
const SHADOW_SOFT = { tan: 0.07 };
// the props' sun shadow offsets (fitShadow, 12-07): depth = a share of the shadow box's depth range, normal = map pixels
const SHADOW_OFFSET = { depth: 0.004, normal: 1.5 };
let _patched = false;
function patchShadowChunk(T) {
  if (_patched) return;
  _patched = true;
  const PIX_PCSS = `
#define PIX_NB 24
#define PIX_NF 56
float pixPCSS( sampler2D shadowMap, vec2 mapSize, float k, vec4 c, float bias ) {
#ifdef PIX_FLOOR
	// (12-06) the FLOOR is not in the shadow map (it casts nothing), so the sun's depth bias (0.0054 x unit along the
	// light, there for the props' own faces) only hid real blockers near it: a part closer than ~2-5 mm to the floor cast
	// no floor shadow, so a whisk wire's shadow broke for 3 cm round its contact (the user: the shadow breaks, a dark stub
	// ending in the air). The floor drops that bias and keeps a margin of 1.0 / (mapSize x k) in depth, about 15 texels of
	// the floor's own depth at the sun's slope: small enough to keep a 1.4 mm wire's contact, big enough that a flat
	// bottom resting on the floor leaves no dotted line along its lit edge (measured 0.1 / 0.25 / 0.5 / 1.0).
	c.z -= bias + 1.0 / ( mapSize.x * k );
#endif
	vec2 uv = c.xy; float zR = c.z, tx = 1.0 / mapSize.x, a0 = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * PI2;
	// (12-07) PAST THE BOX'S FAR PLANE the map holds only its clear value (1.0), and the floor runs on past that plane:
	// with the floor's own offsets a thin band of it read the clear as a blocker = a dotted line across the far floor
	// (the fire axe, cable and pipe cards). Nothing stands behind the far plane, so nothing there is in shadow.
	if ( zR >= 0.99999 ) return 1.0;
	float searchR = clamp( k * 0.12, 2.0 * tx, 0.05 ), sum = 0.0, n = 0.0;
	for ( int i = 0; i < PIX_NB; i ++ ) { float r = sqrt( ( float( i ) + 0.5 ) / float( PIX_NB ) ), th = a0 + float( i ) * 2.39996323;
		float d = unpackRGBAToDepth( texture2D( shadowMap, uv + searchR * r * vec2( cos( th ), sin( th ) ) ) ); if ( d < zR ) { sum += d; n += 1.0; } }
	if ( n < 0.5 ) return 1.0;
	float pr = clamp( k * ( zR - sum / n ), tx, 0.05 ), lit = 0.0;
	for ( int i = 0; i < PIX_NF; i ++ ) { float r = sqrt( ( float( i ) + 0.5 ) / float( PIX_NF ) ), th = a0 + float( i ) * 2.39996323;
		lit += step( zR, unpackRGBAToDepth( texture2D( shadowMap, uv + pr * r * vec2( cos( th ), sin( th ) ) ) ) ); }
	return lit / float( PIX_NF );
}
`;
  try {
    const ch0 = T.ShaderChunk.shadowmap_pars_fragment, g0 = ch0.indexOf("float getShadow("),
      p0 = ch0.indexOf("#if defined( SHADOWMAP_TYPE_PCF )", g0), u0 = ch0.indexOf("#ifdef USE_SHADOWMAP");
    if (g0 > 0 && p0 > g0 && u0 >= 0 && u0 < g0 && ch0.indexOf("pixPCSS") < 0) {
      const ch = ch0.slice(0, p0) + "if ( shadowRadius < 0.0 ) return pixPCSS( shadowMap, shadowMapSize, - shadowRadius, shadowCoord, shadowBias );\n\t\t" + ch0.slice(p0);
      T.ShaderChunk.shadowmap_pars_fragment = ch.slice(0, u0 + 20) + "\n" + PIX_PCSS + ch.slice(u0 + 20);
    } else if (ch0.indexOf("pixPCSS") < 0) {
      SHADOW_SOFT.tan = 0;
      console.warn("[Pixaroma.Props] the three.js shadow code changed: hard shadow edges");
    }
  } catch (e) { SHADOW_SOFT.tan = 0; }
}

// ── the stage ───────────────────────────────────────────────────────────────────────────────────────────────────
const CLAY_BG = 0xb4b4b8;
const ZONES_BG = 0xc6c6c8;
let S = null;
const _restoreSubs = new Set();
export function onContextRestored(fn) { _restoreSubs.add(fn); return () => _restoreSubs.delete(fn); }

function stage() {
  if (S) return S;
  const T = THREE, M = LIB.MAT;
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false, alpha: false });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.domElement.addEventListener("webglcontextlost", (e) => e.preventDefault());
  renderer.domElement.addEventListener("webglcontextrestored", () => { for (const f of [..._restoreSubs]) { try { f(); } catch (_e) { /* one bad subscriber */ } } });
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xffffff, 0x7c7c80, 1.25));
  const sun = new T.DirectionalLight(0xffffff, 2.3);
  sun.position.set(-2.6, 4.2, 3.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.radius = 6; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012;
  Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 3.5, bottom: -1.5, near: 0.5, far: 14 });
  scene.add(sun);
  scene.add(sun.target);   // fitShadow moves it to the scene's centre (the sun keeps its direction)
  // a soft fill from BELOW that fades in only as the camera goes under the horizon
  const under = new T.DirectionalLight(0xffffff, 0);
  under.position.set(0.6, -4, 0.9);
  scene.add(under);
  const floorGeo = new T.PlaneGeometry(400, 400); floorGeo.rotateX(-Math.PI / 2);
  // (12-06) the FLOOR looks its shadow up with NO normal offset. The sun's normalBias (0.012 x unit, ~9 mm at a pan)
  // lifted the floor's lookup point into the lit inside of a pan wherever its underside came within that of the floor,
  // so a pale ring lay round the base of every pan, wok and bowl (the user: lit from below, like a white plate under
  // it). The props keep theirs (it stops acne on their own curved faces); the floor is flat and its constant depth
  // bias is far bigger than one shadow texel's depth step. A/B over 182 props: fuller contact shadows, no acne.
  // (12-06, fix 31) PIX_FLOOR: the floor also drops the constant depth bias (pixPCSS above: a thin wire's contact).
  const floorNoNormalBias = (m, ao = false) => { m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <shadowmap_vertex>", T.ShaderChunk.shadowmap_vertex.replace("shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias", "vec3( 0.0 )"));
      sh.fragmentShader = "#define PIX_FLOOR\n" + sh.fragmentShader;
      if (ao) aoIntoFloor(sh); };
    m.customProgramCacheKey = () => "pixPropsFloorNoBias2" + (ao ? "ao" : ""); return m; };
  const shadowFloor = floorNoNormalBias(new T.ShadowMaterial({ opacity: 0.22 }), true);
  const floor = new T.Mesh(floorGeo, shadowFloor);
  floor.receiveShadow = true;
  scene.add(floor);
  const holder = new T.Group();
  scene.add(holder);
  aoIntoClay(M.clay);
  S = { renderer, scene, sun, under, floor, shadowFloor, holder, floorOn: true,
    FLOOR_MAT: { clay: shadowFloor, zones: floorNoNormalBias(new T.MeshLambertMaterial({ color: 0xa9a9ab })), depth: M.depth, normal: M.normal } };
  return S;
}

// The sun's DIRECTION is the mock-up's (from (-2.6, 4.2, 3)); the shadow box HUGS the scene (the user 11-26: "is the
// shadow pixelated?"). Props are in real metres in the node (a 2 cm gem, a 17 m bridge), so the sun stands back from
// the scene's centre by its own size, the box's depth range is tight, and the two biases are the mock-up's WORLD
// distances times the scene's unit (library REAL): fixed 1.2 cm / 5 mm hid a gem's whole shadow. unit = 1 for props
// built in metres = exactly the mock-up's biases.
const SUN_DIR = [-2.6, 4.2, 3.0];
function fitShadow(obj, unit = 1) {
  const T = THREE, { sun } = S;
  const box = new T.Box3().setFromObject(obj); if (box.isEmpty()) return;
  const d = new T.Vector3(...SUN_DIR).normalize(), C = box.getCenter(new T.Vector3()), R = Math.max(1e-3, box.getBoundingSphere(new T.Sphere()).radius);
  sun.target.position.copy(C);
  sun.position.copy(C).addScaledVector(d, 2 * R + 1);
  sun.target.updateMatrixWorld(true); sun.updateMatrixWorld(true);
  const cam = sun.shadow.camera, pts = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const q = new T.Vector3(x, y, z); pts.push(q, q.clone().addScaledVector(d, -q.y / d.y));
  }
  cam.position.copy(sun.position); cam.lookAt(C); cam.updateMatrixWorld(true);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const q of pts) { const v = q.clone().applyMatrix4(cam.matrixWorldInverse); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); }
  const m = (0.08 + 0.04 * Math.max(x1 - x0, y1 - y0) / unit) * unit;   // the mock-up's margin, in the scene's units
  Object.assign(cam, { left: x0 - m, right: x1 + m, bottom: y0 - m, top: y1 + m });
  cam.near = Math.max(1e-4, -z1 - 2 * m); cam.far = -z0 + 2 * m;   // the camera looks down -z
  if (SHADOW_SOFT.tan > 0) {   // a SQUARE area: the blur is one radius in UV, so x and y must match in metres
    const cx = (cam.left + cam.right) / 2, cy = (cam.bottom + cam.top) / 2, h = Math.max(cam.right - cam.left, cam.top - cam.bottom) / 2;
    Object.assign(cam, { left: cx - h, right: cx + h, bottom: cy - h, top: cy + h });
    sun.shadow.radius = -SHADOW_SOFT.tan * (cam.far - cam.near) / (2 * h);
    // (12-07) THE PROPS' OFFSETS FOLLOW THE SHADOW MAP, not the prop's real size (the user: "light passes through them,
    // or where it should be dark it is lit"; a white crescent under a singing bowl on its cushion, a bright ring round a
    // cup floating in a kava bowl). The old normal offset, 0.012 x unit, was 15-53 shadow-map pixels on a cup, a bowl, a
    // book or a pan: it lifted the lookup point out of every contact's shadow. Now 1.5 pixels. The depth offset is a share
    // of the box's own depth range (the soft-shadow search and filter are sized in that range, so this is what keeps a
    // curved face from shadowing itself at every size): about the old value on a bowl, but no longer under one pixel on
    // the 38 m airliner (its ring moire). The receiver-plane test was tried: stair steps inside concave cups, a wedge on a
    // bowl's flared wall; dropped (light_1207 in the props tools).
    sun.shadow.bias = -SHADOW_OFFSET.depth;
    sun.shadow.normalBias = SHADOW_OFFSET.normal * 2 * h / sun.shadow.mapSize.x;
  } else {   // the stock PCF fallback: the mock-up's offsets
    sun.shadow.bias = -0.0054 * unit / (cam.far - cam.near);
    sun.shadow.normalBias = 0.012 * unit;
    sun.shadow.radius = 6;
  }
  cam.updateProjectionMatrix();
}

/** Zones BY PROP: one flat colour per prop, in this order (the words name them; 8 = MAX_OBJECTS). Saturated, far from
 *  the zones floor grey and from each other (red / orange / yellow and blue / cyan / green / purple / pink). */
export const PROP_COLOURS = [["red", 0xe8513f], ["blue", 0x4f8ff0], ["yellow", 0xf2d24a], ["green", 0x4fc06a],
  ["purple", 0xa65ce6], ["orange", 0xf28c28], ["cyan", 0x2ec4c4], ["pink", 0xf06aa8]];
let _propMats = null;
function propMat(i) {
  if (!_propMats) _propMats = PROP_COLOURS.map(([, c]) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));
  return _propMats[((i % _propMats.length) + _propMats.length) % _propMats.length];
}

/** The materials and the floor for a look. clay: the clay colour; shadow: the ground shadow (clay only); byProp: the
 *  zones look gives each prop (each child of g carrying userData.pixObj) one colour instead of its part colours. */
function setLook(g, mode, shadow, byProp = false) {
  const M = LIB.MAT;
  g.traverse((o) => {
    if (!o.isMesh) return;
    const z = o.userData.zone;
    o.material = mode === "clay" ? M.clay : mode === "zones" ? (z === "body" ? M.zBody : z === "glass" ? M.zGlass : z === "label" ? M.zLabel : z === "liquid" ? M.zLiquid : z === "foot" ? M.zFoot : M.zCap)
      : mode === "depth" ? M.depth : mode === "normal" ? M.normal : M.mask;
    o.castShadow = true; o.receiveShadow = true;
  });
  if (mode === "zones" && byProp) {
    for (const h of g.children) {
      const i = h.userData.pixObj;
      if (i === undefined) continue;
      const m = propMat(i);
      h.traverse((o) => { if (o.isMesh) o.material = m; });
    }
  }
  const sh = mode === "clay" && shadow;
  S.floor.visible = S.floorOn = mode !== "mask" && !(mode === "clay" && !sh);
  S.floor.material = S.FLOOR_MAT[mode] || S.shadowFloor;
  S.floor.receiveShadow = sh;
  S.sun.castShadow = sh;
  S.scene.background = new THREE.Color(mode === "clay" ? CLAY_BG : mode === "zones" ? ZONES_BG : 0x000000);
}
function underFill(cam) {
  const v = cam.getWorldDirection(new THREE.Vector3());
  S.under.intensity = 1.1 * Math.min(1, Math.max(0, v.y / 0.5));
  S.floor.visible = S.floorOn && cam.position.y > 0.001;
}

// ── the scene of a state ────────────────────────────────────────────────────────────────────────────────────────
// A slider that MOVES a part (a lid, a door, a lamp head) must not move the camera: these props are framed over the
// slider's whole swing (the mock-up's POSE_KEYS, 11-27), always, so the framing never depends on edit history.
const POSE_KEYS = { can: ["h_down"], chest: ["open"], door: ["open"], softbox: ["tilt"] };

/** A prop's values for a stored object: its preset (by name, else the first) under the stored P, every key checked
 *  against the prop's own sliders (a choice must be one of its options, a number stays in its range). */
export function propValues(o, mine = null) {
  const pr = LIB.PROPS[o.id] || LIB.PROPS.bottle;
  const list = presetList(o.id, mine);
  const base = (list.find((p) => p.name === o.preset) || pr.PRESETS[0] || { v: pr.DEF }).v;
  const P = { ...pr.DEF, ...base };
  for (const k of Object.keys(pr.DEF)) {
    if (!(k in (o.P || {}))) continue;
    const v = o.P[k], r = pr.ROWDEF[k], d = pr.DEF[k];
    if (r && r.type === "choice") { if (r.opts.some(([val]) => val === v)) P[k] = v; }
    else if (typeof d === "number") { if (typeof v === "number" && Number.isFinite(v)) P[k] = r ? Math.min(r.max, Math.max(r.min, v)) : v; }
    else if (typeof v === typeof d) P[k] = v;
  }
  return P;
}
/** The presets of a prop: the library's, then "My presets" (from the user's settings, merged over the defaults). */
/** A prop's library entry; a prop this install does not have (a workflow saved with a NEWER Pixaroma) falls back to the
 *  bottle, as buildScene draws it, and keeps its stored id so an update shows it (review 11-30: the editor's panel and
 *  the face's preset list threw on `LIB.PROPS[id].x`). */
export const propOf = (id) => LIB.PROPS[id] || LIB.PROPS.bottle;
export function presetList(id, mine = null) {
  const pr = LIB.PROPS[id]; if (!pr) return [];
  const my = (mine && Array.isArray(mine[id]) ? mine[id] : []).map((u) => ({ name: u.name, v: { ...pr.DEF, ...u.v }, mine: true }));
  return [...pr.PRESETS, ...my];
}

const _posePts = new Map();
function posePts(id, P, k) {
  const key = id + JSON.stringify(Object.keys(P).sort().filter((x) => x !== k).map((x) => [x, P[x]]));
  if (_posePts.has(key)) return _posePts.get(key);
  const pr = LIB.PROPS[id], r = pr.ROWDEF[k], all = [], v = new THREE.Vector3();
  for (let i = 0; i <= 6; i++) {
    const g = pr.mesh({ ...P, [k]: r.min + (r.max - r.min) * i / 6 }); g.updateMatrixWorld(true);
    g.traverse((o) => { if (!o.isMesh || !o.geometry || !o.visible) return; const p = o.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 1200));
      for (let j = 0; j < p.count; j += step) { v.fromBufferAttribute(p, j).applyMatrix4(o.matrixWorld); all.push(v.x, v.y, v.z); } });
    disposeTree(g);
  }
  const keep = new Set(), D = SUPPORT_DIRS;
  for (let q = 0; q < D.length; q += 3) { let best = -Infinity, bi = 0;
    for (let j = 0; j < all.length; j += 3) { const s = all[j] * D[q] + all[j + 1] * D[q + 1] + all[j + 2] * D[q + 2]; if (s > best) { best = s; bi = j; } } keep.add(bi); }
  const pts = []; for (const j of keep) pts.push(all[j], all[j + 1], all[j + 2]);
  _posePts.set(key, pts);
  if (_posePts.size > 40) _posePts.delete(_posePts.keys().next().value);
  return pts;
}
const SUPPORT_DIRS = (() => { const d = [], n = 240, ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y); d.push(r * Math.cos(ga * i), y, r * Math.sin(ga * i)); } return d; })();

export function disposeTree(g) { g?.traverse?.((o) => { if (o.geometry) o.geometry.dispose(); }); }

// ── tilt (12-06, the user: "Turn only has this one rotation; if I want to rotate an object on the other axis") ──
// tiltF tips the prop forward / back (+ = its top toward its own front, +z), tiltS sideways (+ = its top toward its
// own right, +x seen from its front), in degrees, round the prop's own centre and INSIDE its turn (the holder turns
// it, then scales it). Then it RESTS: its lowest point goes back to the height the upright prop's lowest point had
// (the floor, the top it stands on, a flying prop's height), so nothing goes under the floor and nothing floats.
// Upright (both 0) the prop is mounted exactly as before, with no extra groups: an old scene draws byte-identically.
export const tiltOf = (o) => [Number(o?.tiltF) || 0, Number(o?.tiltS) || 0];
export const isTilted = (o) => { const [f, s] = tiltOf(o); return !!(f || s); };
/** The lowest y of a group's VISIBLE meshes, every vertex, in the group's parent space (null: nothing drawn). */
function lowY(obj) {
  obj.updateMatrixWorld(true);
  let lo = Infinity;
  const v = new THREE.Vector3();
  obj.traverseVisible((m) => {
    const p = m.isMesh && m.geometry?.attributes?.position; if (!p) return;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (v.y < lo) lo = v.y; }
  });
  return lo === Infinity ? null : lo;
}
/** Put a built prop `g` in its holder, tipped by the object's tilt and rested (see above). */
function mount(holder, g, o) {
  const [tf, ts] = tiltOf(o);
  if (!tf && !ts) { holder.add(g); return; }
  const T = THREE;
  g.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(g, true), y0 = lowY(g);
  if (box.isEmpty() || y0 === null) { holder.add(g); return; }
  const c = box.getCenter(new T.Vector3()), tilt = new T.Group(), off = new T.Group();
  off.position.copy(c).negate();
  off.add(g);
  tilt.add(off);
  tilt.position.copy(c);
  tilt.rotation.set(tf * D2R, 0, -ts * D2R);
  tilt.position.y += y0 - lowY(tilt);
  tilt.userData.pixTilt = true;
  // a flying prop's height: the editor grabs a prop on the level of holder.children[0].userData.air (editor.mjs, the
  // 11-30 fly_drag fix); with the tilt group in between it read 0 and the drag ran away from the pointer (review 12-06)
  if (g.userData?.air) tilt.userData.air = g.userData.air;
  holder.add(tilt);
}

/** The support an object stands on (an index into the same list), or -1 = the floor. */
export function supportOf(objects, i) {
  const j = objects[i]?.on;
  return Number.isInteger(j) && j >= 0 && j < objects.length && j !== i ? j : -1;
}
/** The indices in support order: everything on the floor first, then what stands on it, and so on. */
function supportOrder(objects) {
  const depth = (i) => { let d = 0, j = supportOf(objects, i); while (j >= 0 && d < 9) { d++; j = supportOf(objects, j); } return d; };
  return objects.map((_, i) => i).sort((a, b) => depth(a) - depth(b) || a - b);
}
let _rayMat = null;
/** The height of a built group's top under world (x, z): a ray straight down, both faces counted (some tops are
 *  wound downward); null when the ray misses it. */
export function topAt(group, x, z) {
  const T = THREE;
  group.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(group, true);
  if (box.isEmpty()) return null;
  if (!_rayMat) _rayMat = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const ms = [], old = [];
  group.traverse((m) => { if (m.isMesh && m.visible) { ms.push(m); old.push(m.material); m.material = _rayMat; } });
  const ray = new T.Raycaster(new T.Vector3(x, box.max.y + 1, z), new T.Vector3(0, -1, 0));
  const h = ray.intersectObjects(ms, false)[0];
  ms.forEach((m, k) => { m.material = old[k]; });
  return h ? h.point.y : null;
}
/** topAt for many (x, z) points at once (one material swap): the top's height under each, or null. */
function topsAt(group, xz) {
  const T = THREE;
  group.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(group, true);
  if (box.isEmpty()) return xz.map(() => null);
  if (!_rayMat) _rayMat = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const ms = [], old = [];
  group.traverse((m) => { if (m.isMesh && m.visible) { ms.push(m); old.push(m.material); m.material = _rayMat; } });
  const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0);
  const out = xz.map(([x, z]) => { ray.set(new T.Vector3(x, box.max.y + 1, z), down); const h = ray.intersectObjects(ms, false)[0]; return h ? h.point.y : null; });
  ms.forEach((m, k) => { m.material = old[k]; });
  return out;
}
/** The height a TILTED prop (or a prop on a tilted support) stands at on its support (12-06): a tipped prop touches
 *  at its lowest edge and a tipped top slopes, so the top under the CENTRE is not where it rests. Its lowest points
 *  (the bottom fifth of its height, the lowest of each cell of an 8 x 8 grid over them) each take the top under them;
 *  the prop is raised until none is below its top. The centre must still be over the support (as for an upright prop:
 *  else it falls to the floor). null = it does not stand on it. */
function restOn(hi, hj, o) {
  const T = THREE;
  if (topAt(hj, o.x, o.z) === null) return null;
  const y0 = hi.position.y;
  hi.position.y = 0;
  hi.updateMatrixWorld(true);
  const pts = [], v = new T.Vector3();
  let lo = Infinity, top = -Infinity;
  hi.traverseVisible((m) => { const p = m.isMesh && m.geometry?.attributes?.position; if (!p) return;
    for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld); pts.push(v.x, v.y, v.z); if (v.y < lo) lo = v.y; if (v.y > top) top = v.y; } });
  hi.position.y = y0;
  if (!pts.length) return null;
  const band = lo + Math.max(1e-5, 0.2 * (top - lo));
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let k = 0; k < pts.length; k += 3) if (pts[k + 1] <= band) { x0 = Math.min(x0, pts[k]); x1 = Math.max(x1, pts[k]); z0 = Math.min(z0, pts[k + 2]); z1 = Math.max(z1, pts[k + 2]); }
  const cell = new Map(), N = 8;
  for (let k = 0; k < pts.length; k += 3) {
    if (pts[k + 1] > band) continue;
    const cx = Math.min(N - 1, Math.floor((pts[k] - x0) / Math.max(1e-9, x1 - x0) * N)), cz = Math.min(N - 1, Math.floor((pts[k + 2] - z0) / Math.max(1e-9, z1 - z0) * N));
    const key = cx * N + cz, cur = cell.get(key);
    if (cur === undefined || pts[k + 1] < pts[cur + 1]) cell.set(key, k);
  }
  const low = [...cell.values()], tops = topsAt(hj, low.map((k) => [pts[k], pts[k + 2]]));
  let y = -Infinity;
  low.forEach((k, q) => { if (tops[q] !== null) y = Math.max(y, tops[q] - pts[k + 1]); });
  return y === -Infinity ? null : y;
}
/** Where object i stands on support j: the top under its centre (an upright prop on an upright support, as since
 *  11-28), or restOn when either is tilted. null = not on it (it stands on the floor). */
function standY(hs, objects, i, j) {
  // a FLYING prop (built lifted by its air) does not rest: it hovers its air height over the top under its centre, tilted or
  // not, as an upright one does (review 12-06: resting made a tipped UFO or bat land, or hover lower over a slope)
  const flies = hs[i].children[0]?.userData?.air > 0;
  return !flies && (isTilted(objects[i]) || isTilted(objects[j])) ? restOn(hs[i], hs[j], objects[i]) : topAt(hs[j], objects[i].x, objects[i].z);
}

// Built prop meshes kept for stackInfo (review 11: in a scene with anything stacked, every move / drag frame built
// every prop 2-4 times just to read heights: 75-150 ms a move with 8 props). A cached mesh is only ever CLONED (the
// clones share its geometry and are dropped, never disposed); the cache owns the geometry and frees it on eviction.
const _meshCache = new Map();
function cachedMesh(o, mine) {
  const pr = LIB.PROPS[o.id] || LIB.PROPS.bottle, P = propValues(o, mine), key = `${o.id}|${JSON.stringify(P)}`;
  let g = _meshCache.get(key);
  if (g) _meshCache.delete(key);
  else { try { g = pr.mesh(P); } catch (e) { g = new THREE.Group(); } }
  _meshCache.set(key, g);   // most recent last
  // 24 > the 8 props of one state, so a call never evicts a mesh it is still using
  if (_meshCache.size > 24) { const k0 = _meshCache.keys().next().value; disposeTree(_meshCache.get(k0)); _meshCache.delete(k0); }
  return { g: g.clone(), pr };
}
/** Each object's height range [bottom, top] and what it really stands on (-1 = the floor), placed exactly as
 *  buildScene places them, from the cached meshes. */
export function stackInfo(st, mine = null) {
  const T = THREE;
  const hs = st.objects.map((o) => { const { g, pr } = cachedMesh(o, mine), h = new T.Group(); mount(h, g, o);
    h.position.set(o.x, o.y || 0, o.z); h.rotation.y = (o.turn || 0) * Math.PI / 180; h.scale.setScalar((o.scale || 1) * (pr.real || 1)); return h; });
  const on = st.objects.map(() => -1);
  for (const i of supportOrder(st.objects)) {
    const j = supportOf(st.objects, i);
    if (j < 0) continue;
    const y = standY(hs, st.objects, i, j);
    if (y === null) { hs[i].position.y = 0; continue; }
    hs[i].position.y = y; on[i] = j;
  }
  const rng = hs.map((h) => { h.updateMatrixWorld(true); const b = new T.Box3().setFromObject(h, true); return b.isEmpty() ? [0, 0] : [b.min.y, b.max.y]; });
  return { rng, on };
}

/** Build a state's objects into one group: { root, pts (the fit's sample points), box, key, objs }. A prop that stands
 *  on another (object.on = its index) sits on that prop's top under its own centre (11-28: a perfume on a podium, a cup
 *  on a table); objs[i].on says which it really stands on (-1 when its centre is not over it: then it is on the floor). */
export function buildScene(st, mine = null) {
  const T = THREE, root = new T.Group(), pts = [], fpts = [], v = new T.Vector3(), objs = [], built = [];
  for (const o of st.objects) {
    const pr = LIB.PROPS[o.id] || LIB.PROPS.bottle, P = propValues(o, mine);
    let g;
    try { g = pr.mesh(P); } catch (e) { console.warn("[Pixaroma.Props] could not build", o.id, e); g = new T.Group(); }
    const holder = new T.Group();
    mount(holder, g, o);   // tipped by its tilt and rested (12-06); upright = holder.add(g) as before
    holder.position.set(o.x, o.y || 0, o.z);
    holder.rotation.y = (o.turn || 0) * Math.PI / 180;
    holder.scale.setScalar((o.scale || 1) * (pr.real || 1));   // pr.real: metres per unit (library.mjs REAL)
    holder.userData.pixObj = objs.length;
    root.add(holder);
    built.push({ holder, g, o, pr, P });
    objs.push({ id: o.id, P, noun: pr.noun, on: -1, ...(isTilted(o) ? { tilt: tiltOf(o) } : {}) });
  }
  // stacked props, supports first
  const hs = built.map((b) => b.holder);
  for (const i of supportOrder(st.objects)) {
    const j = supportOf(st.objects, i);
    if (j < 0) continue;
    const y = standY(hs, st.objects, i, j);
    if (y === null) { built[i].holder.position.y = 0; continue; }
    built[i].holder.position.y = y;
    objs[i].on = j;
  }
  for (const { holder, g, o, pr, P } of built) {
    holder.updateMatrixWorld(true);
    const pk = POSE_KEYS[o.id];
    if (pk && pr.ROWDEF[pk[0]]) {
      const lp = posePts(o.id, P, pk[0]);
      for (let i = 0; i < lp.length; i += 3) { v.set(lp[i], lp[i + 1], lp[i + 2]).applyMatrix4((g.parent || holder).matrixWorld); pts.push(v.x, v.y, v.z); }
    } else {
      g.traverse((m) => { if (!m.isMesh || !m.geometry || !m.visible) return; const p = m.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 2500));
        for (let i = 0; i < p.count; i += step) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pts.push(v.x, v.y, v.z); } });
    }
    // (11-30) a FLYING prop (its mesh says userData.air): its SHADOW is framed too, the one thing that says it flies (a
    // drone 15 cm up, framed alone, showed nothing under it). The box corners cast along the sun onto its floor, kept in
    // their OWN list that only fitView reads (in pts they made the prop's footprint a rectangle, review 11-30)
    if (g.userData?.air > 0) { const b = new T.Box3().setFromObject(holder, true), y0 = holder.position.y || 0, d = new T.Vector3(...SUN_DIR).normalize();
      if (!b.isEmpty()) for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { const k = (y - y0) / d.y; fpts.push(x - d.x * k, y0, z - d.z * k); } }
  }
  root.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(root, true);
  // the scene's unit: the biggest metres-per-unit factor, but never more than 1.5x the scene's real size, so a small
  // prop built in metres (dice, pen: factor 1) gets a small unit too; with unit 1 its depth came out black and its
  // shadow vanished (review 2026-11-27). Big props and REAL-scaled props keep their unit (the cap is above it).
  const dims = box.isEmpty() ? null : box.getSize(new T.Vector3());
  const realMax = Math.max(...st.objects.map((o) => (o.scale || 1) * (LIB.PROPS[o.id]?.real || 1)));
  const unit = Math.max(1e-3, dims ? Math.min(realMax, 1.5 * Math.max(dims.x, dims.y, dims.z)) : realMax);
  return { root, pts, fpts, box, objs, unit };
}

// ── the camera ──────────────────────────────────────────────────────────────────────────────────────────────────
const FOV = 34, FILL = 0.86, FLOOR_EYE = 0.01;
const D2R = Math.PI / 180;
function viewBasis(az, el) {
  const T = THREE, A = az * D2R, E = el * D2R;
  const d = new T.Vector3(Math.sin(A) * Math.cos(E), Math.sin(E), Math.cos(A) * Math.cos(E));
  const rt = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), d); if (rt.lengthSq() < 1e-6) rt.set(1, 0, 0); rt.normalize();
  const up = new T.Vector3().crossVectors(d, rt).normalize();
  return { d, rt, up };
}
/** The mock-up's fit: project the scene's own points for this view, centre them, fill 86 % of the frame. */
export function fitView(sc, az, el, aspect) {
  const T = THREE, pts = sc.fpts?.length ? sc.pts.concat(sc.fpts) : sc.pts;   // + a flying prop's shadow (buildScene)
  if (!pts.length) return { dist: 4, target: new T.Vector3(0, 0.5, 0) };
  const { d, rt, up } = viewBasis(az, el), tv = Math.tan(17 * D2R) * FILL, th = tv * aspect;
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (let i = 0; i < pts.length; i += 3) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); z0 = Math.min(z0, pts[i + 2]); z1 = Math.max(z1, pts[i + 2]); }
  const t = new T.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const proj = (i) => { const x = pts[i] - t.x, y = pts[i + 1] - t.y, z = pts[i + 2] - t.z; return [x * rt.x + y * rt.y + z * rt.z, x * up.x + y * up.y + z * up.z, x * d.x + y * d.y + z * d.z]; };
  let dist = 0;
  for (let it = 0; ; it++) {
    dist = 0;
    for (let i = 0; i < pts.length; i += 3) { const [px, py, pz] = proj(i); dist = Math.max(dist, pz + Math.abs(px) / th, pz + Math.abs(py) / tv); }
    if (it === 3) break;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (let i = 0; i < pts.length; i += 3) { const [px, py, pz] = proj(i), k = Math.max(1e-3, dist - pz); a0 = Math.min(a0, px / k); a1 = Math.max(a1, px / k); b0 = Math.min(b0, py / k); b1 = Math.max(b1, py / k); }
    t.addScaledVector(rt, (a0 + a1) / 2 * dist).addScaledVector(up, (b0 + b1) / 2 * dist);
  }
  // (the mock-up clamped dist at 0.9: a 17 cm pen or a mug at real size then filled a third of the frame)
  return { dist: Math.max(1e-3, dist), target: t };
}
/** The lowest elevation (deg) a camera may take with the floor on: like a camera on a table, just above it (1 cm, or
 *  less for a tiny prop seen from close). */
export function minEl(targetY, dist) {
  const eye = Math.min(FLOOR_EYE, dist * 0.03);
  return -Math.asin(Math.min(1, Math.max(-1, (targetY - eye) / Math.max(1e-6, dist)))) / D2R;
}
/** The three.js camera for a stored relative camera. Returns { camera, fit, el } (el = after the floor stop). */
export function cameraFor(sc, cam, aspect, shadow) {
  const T = THREE, f = fitView(sc, cam.az, cam.el, aspect);
  const { rt, up } = viewBasis(cam.az, cam.el);
  const dist = f.dist * cam.zoom;
  const target = f.target.clone().addScaledVector(rt, cam.px * f.dist).addScaledVector(up, cam.py * f.dist);
  let el = cam.el;
  if (shadow) el = Math.max(el, minEl(target.y, dist));
  const b = viewBasis(cam.az, el);
  // near / far follow the distance: a die 2 cm tall is framed from ~6 cm, a bridge from ~60 m
  const camera = new T.PerspectiveCamera(FOV, aspect, Math.min(0.05, Math.max(0.0005, dist * 0.02)), Math.max(dist * 8, 20));
  camera.position.copy(target).addScaledVector(b.d, dist);
  camera.lookAt(target);
  camera.updateMatrixWorld(true);
  return { camera, fit: f, el, target, dist };
}
function viewSpan(sc, pos, fwd) {
  const a = sc.pts; let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < a.length; i += 3) { const z = (a[i] - pos.x) * fwd.x + (a[i + 1] - pos.y) * fwd.y + (a[i + 2] - pos.z) * fwd.z; if (z < lo) lo = z; if (z > hi) hi = z; }
  return lo <= hi ? [lo, hi] : null;
}
/** The depth look's near / far: the mock-up's planes, pushed out only when the scene's own points would pass them. */
function depthCamera(sc, c) {
  const dc = c.camera.clone(), pos = c.camera.position, d = pos.distanceTo(c.target);
  // the mock-up's 0.6 floor was in the prop's own units: scaled by the scene's unit (library REAL), the depth range of
  // a real-size mug keeps the contrast it had in the mock-up
  // (11-30) the props' own height, not the top's height above the floor: a flying prop (the bat at 0.5-1 m) counted its
  // height in the air and its depth came out almost black (greys 7-9 of 255)
  const u = sc.unit || 1, Ht = Math.max(0.05 * u, sc.box.isEmpty() ? u : sc.box.max.y - Math.max(0, sc.box.min.y)), rad = Math.max(Ht, 0.6 * u) * 0.62;
  let near = d - rad * 1.3, far = d + rad * 3.2;
  const s = viewSpan(sc, pos, c.camera.getWorldDirection(new THREE.Vector3()));
  if (s) { const m = 0.04 * Math.max(0.05, s[1] - s[0]); near = Math.min(near, s[0] - m); far = Math.max(far, s[1] + m); }
  // The depth look's grey = (1/z - 1/far) / (1/near - 1/far), CLAMPED (depthClamp below): exactly what the plain depth
  // material drew between these planes, but the camera itself clips only at its own tiny near, so the floor in front
  // of the props is WHITE (near) instead of cut off and drawn black (= far). A floor pulled into the range instead
  // squashed the props near-black in low views (review rounds 1-2, 2026-11-27).
  DEPTH_RANGE.near.value = Math.max(c.camera.near, near); DEPTH_RANGE.far.value = far;
  dc.near = c.camera.near; dc.far = far * 1.02; dc.updateProjectionMatrix();
  return dc;
}
const DEPTH_RANGE = { near: { value: 0.1 }, far: { value: 10 } };
/** Once: the shared depth material writes the clamped inverse depth from DEPTH_RANGE (same picture, no clipping). */
function depthClamp() {
  const m = LIB.MAT.depth;
  if (m.userData.pixClamp) return;
  m.userData.pixClamp = true;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDNear = DEPTH_RANGE.near; sh.uniforms.uDFar = DEPTH_RANGE.far;
    sh.fragmentShader = "uniform float uDNear;\nuniform float uDFar;\n" + sh.fragmentShader.replace(
      "gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );",
      "float wz = max( vHighPrecisionZW[1], 1e-6 );\n\tgl_FragColor = vec4( vec3( clamp( ( 1.0 / wz - 1.0 / uDFar ) / ( 1.0 / uDNear - 1.0 / uDFar ), 0.0, 1.0 ) ), opacity );");
  };
  m.customProgramCacheKey = () => "pixPropsDepthClamp1";
  m.needsUpdate = true;
}

// ── contact shadows: ambient occlusion on the CLAY picture only (12-07) ────────────────────────────────────────────
// The user (12-07, twice): "light passes through them, or where it should be dark it is lit": the sky light (the
// hemisphere) reached the inside of a bowl, the crease under a bowl on its cushion, the pages under a book's cover and
// the slats of a crate exactly like an open face. Each clay frame now first draws the scene's depth + normals, then a
// screen-space AO (a hemisphere of samples round each pixel's normal, AO.r x the scene's size in metres, so it reads the
// same at every zoom), smoothed by a depth-aware 7 x 7 blur; the clay material multiplies only its SKY light by it (the
// sun keeps its own shadow), and the floor darkens a little round what stands on it. Mask, depth, normal and zones never
// run it (their pictures stay byte-identical).
const AO = { r: 0.05, pow: 2.5, floor: 0.32, n: 24 };
const AOU = { tAO: { value: null }, tZ: { value: null }, projInv: { value: null }, res: { value: null }, on: { value: 0 }, floor: { value: AO.floor } };
let _ao = null;
// The AO is read from whichever of the 3 x 3 pixels round this one holds THIS surface's depth: at a silhouette the pixel
// itself may hold the surface behind (the AO pass has no antialiasing), and its AO drew 1-pixel dashes along the edge
// (a bust on its pedestal).
const AO_HEAD = `uniform sampler2D tPixAO;
uniform sampler2D tPixZ;
uniform mat4 uPixProjInv;
uniform vec2 uPixAORes;
uniform float uPixAOOn;
uniform float uPixAOFloor;
float pixAOz( vec2 uv, float d ) { vec4 p = uPixProjInv * vec4( vec3( uv, d ) * 2.0 - 1.0, 1.0 ); return p.z / p.w; }
float pixAO() {
	if ( uPixAOOn < 0.5 ) return 1.0;
	vec2 px = 1.0 / uPixAORes, uv0 = gl_FragCoord.xy * px;
	float zf = pixAOz( uv0, gl_FragCoord.z ), best = 1e20, ao = 1.0;
	for ( int j = - 1; j <= 1; j ++ ) for ( int i = - 1; i <= 1; i ++ ) {
		vec2 uv = uv0 + vec2( float( i ), float( j ) ) * px;
		float dz = abs( pixAOz( uv, texture2D( tPixZ, uv ).x ) - zf );
		if ( dz < best ) { best = dz; ao = texture2D( tPixAO, uv ).r; }
	}
	return ao;
}
`;
function aoUniforms(sh) { sh.uniforms.tPixAO = AOU.tAO; sh.uniforms.tPixZ = AOU.tZ; sh.uniforms.uPixProjInv = AOU.projInv; sh.uniforms.uPixAORes = AOU.res; sh.uniforms.uPixAOOn = AOU.on; sh.uniforms.uPixAOFloor = AOU.floor; }
/** The clay material multiplies its sky (indirect) light by the AO. Once (LIB.MAT.clay is shared). */
function aoIntoClay(m) {
  if (m.userData.pixAO) return;
  m.userData.pixAO = true;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    aoUniforms(sh);
    sh.fragmentShader = AO_HEAD + sh.fragmentShader.replace("#include <aomap_fragment>",
      "#include <aomap_fragment>\n\t{ float pao = pixAO(); reflectedLight.indirectDiffuse *= pao; reflectedLight.indirectSpecular *= pao; }");
  };
  m.customProgramCacheKey = () => "pixPropsClayAO2";
  m.needsUpdate = true;
}
/** The clay floor (a shadow catcher) darkens a little where the AO says something stands close. */
function aoIntoFloor(sh) {
  aoUniforms(sh);
  sh.fragmentShader = AO_HEAD + sh.fragmentShader.replace("gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );",
    "float pa = opacity * ( 1.0 - getShadowMask() ), pd = uPixAOFloor * ( 1.0 - pixAO() );\n\tgl_FragColor = vec4( color, 1.0 - ( 1.0 - pa ) * ( 1.0 - pd ) );");
}
const AO_VS = "varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }";
const AO_POS = "uniform sampler2D tDepth;\nuniform mat4 uProjInv;\nvarying vec2 vUv;\nvec3 vpos( vec2 uv ) { float d = texture2D( tDepth, uv ).x; vec4 p = uProjInv * vec4( vec3( uv, d ) * 2.0 - 1.0, 1.0 ); return p.xyz / p.w; }\n";
const AO_FS = (n) => `#define NS ${n}
${AO_POS}uniform sampler2D tNormal;
uniform mat4 uProj;
uniform vec3 uKernel[ NS ];
uniform float uR;
uniform float uPow;
uniform vec2 uFade;
void main() {
	if ( texture2D( tDepth, vUv ).x >= 1.0 ) { gl_FragColor = vec4( 1.0 ); return; }
	vec3 P = vpos( vUv );
	float fade = 1.0 - smoothstep( uFade.x, uFade.y, - P.z );
	if ( fade <= 0.0 ) { gl_FragColor = vec4( 1.0 ); return; }
	vec3 N = normalize( texture2D( tNormal, vUv ).xyz * 2.0 - 1.0 );
	float a = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
	vec3 rv = vec3( cos( a ), sin( a ), 0.0 ), Tg = rv - N * dot( rv, N );
	Tg = dot( Tg, Tg ) > 1e-6 ? normalize( Tg ) : normalize( cross( N, vec3( 0.0, 0.0, 1.0 ) + vec3( 1e-3 ) ) );
	vec3 Bt = cross( N, Tg );
	float occ = 0.0, js = 0.7 + 0.3 * fract( 52.9829189 * fract( dot( gl_FragCoord.yx, vec2( 0.06711056, 0.00583715 ) ) ) );
	for ( int i = 0; i < NS; i ++ ) {
		vec3 Q = P + ( Tg * uKernel[ i ].x + Bt * uKernel[ i ].y + N * uKernel[ i ].z ) * ( uR * js );
		vec4 q = uProj * vec4( Q, 1.0 );
		vec2 su = q.xy / q.w * 0.5 + 0.5;
		if ( su.x < 0.0 || su.x > 1.0 || su.y < 0.0 || su.y > 1.0 ) continue;
		float sz = vpos( su ).z;
		occ += ( sz >= Q.z + 0.05 * uR ? 1.0 : 0.0 ) * smoothstep( 0.0, 1.0, uR / max( 1e-9, abs( P.z - sz ) ) );
	}
	gl_FragColor = vec4( vec3( mix( 1.0, pow( max( 0.0, 1.0 - occ / float( NS ) ), uPow ), fade ) ), 1.0 );
}`;
const AO_BLUR = `${AO_POS}uniform sampler2D tAO;
uniform vec2 uTexel;
uniform float uR;
void main() {
	if ( texture2D( tDepth, vUv ).x >= 1.0 ) { gl_FragColor = vec4( 1.0 ); return; }
	float z0 = vpos( vUv ).z, s = 0.0, w = 0.0;
	for ( int y = - 3; y <= 3; y ++ ) for ( int x = - 3; x <= 3; x ++ ) {
		vec2 uv = vUv + vec2( float( x ), float( y ) ) * uTexel;
		float wt = max( 0.0, 1.0 - abs( vpos( uv ).z - z0 ) / ( 0.2 * uR ) );
		s += texture2D( tAO, uv ).r * wt; w += wt;
	}
	gl_FragColor = vec4( vec3( w > 0.0 ? s / w : texture2D( tAO, vUv ).r ), 1.0 );
}`;
function aoKit() {
  if (_ao) return _ao;
  const T = THREE, tg = () => new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const nd = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType });
  nd.depthTexture = new T.DepthTexture(1, 1);
  nd.depthTexture.type = T.UnsignedIntType;
  // a cosine-leaning hemisphere of AO.n directions (none closer than 9 degrees to the surface: grazing samples read the
  // surface itself as a blocker = grain on flat faces), longer toward the end (more samples close to the point)
  const kernel = [];
  for (let i = 0; i < AO.n; i++) {
    const u = (i + 0.5) / AO.n, ph = i * 2.39996323, z = Math.sqrt(1 - u), rr = Math.sqrt(u), s = 0.15 + 0.85 * ((i + 1) / AO.n) ** 2;
    kernel.push(new T.Vector3(rr * Math.cos(ph) * s, rr * Math.sin(ph) * s, Math.max(0.15, z) * s));
  }
  const proj = { value: new T.Matrix4() }, projInv = { value: new T.Matrix4() }, R = { value: 1 };
  const aoMat = new T.ShaderMaterial({ vertexShader: AO_VS, fragmentShader: AO_FS(AO.n), depthTest: false, depthWrite: false,
    uniforms: { tDepth: { value: nd.depthTexture }, tNormal: { value: nd.texture }, uProj: proj, uProjInv: projInv, uKernel: { value: kernel }, uR: R, uPow: { value: AO.pow }, uFade: { value: new T.Vector2() } } });
  const raw = tg(), blur = tg();
  const blurMat = new T.ShaderMaterial({ vertexShader: AO_VS, fragmentShader: AO_BLUR, depthTest: false, depthWrite: false,
    uniforms: { tDepth: { value: nd.depthTexture }, tAO: { value: raw.texture }, uProjInv: projInv, uTexel: { value: new T.Vector2() }, uR: R } });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), aoMat);
  quad.frustumCulled = false;
  const qScene = new T.Scene(); qScene.add(quad);
  const nrm = new T.MeshNormalMaterial({ side: T.DoubleSide });
  AOU.res.value = new T.Vector2(1, 1); AOU.projInv.value = new T.Matrix4(); AOU.tZ.value = nd.depthTexture;
  _ao = { nd, raw, blur, aoMat, blurMat, quad, qScene, qCam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), nrm, proj, projInv, R };
  return _ao;
}
/** Draw the AO of the stage as it is set up for this frame (clay look, floor on or off) into the blur target. */
function aoPass(sc, cam, pw, ph) {
  const T = THREE, r = S.renderer, K = aoKit();
  for (const t of [K.nd, K.raw, K.blur]) if (t.width !== pw || t.height !== ph) t.setSize(pw, ph);
  const size = sc.box && !sc.box.isEmpty() ? sc.box.getSize(new T.Vector3()) : new T.Vector3(1, 1, 1);
  K.R.value = AO.r * Math.max(1e-3, size.x, size.y, size.z);
  // the floor far behind the props: its depth there is too coarse for samples this small (a dark line at the horizon)
  const ctr = sc.box && !sc.box.isEmpty() ? sc.box.getCenter(new T.Vector3()) : new T.Vector3(), rad = Math.max(1e-3, size.length() / 2), dc = cam.position.distanceTo(ctr);
  K.aoMat.uniforms.uFade.value.set(dc + 2 * rad, dc + 4 * rad);
  K.proj.value.copy(cam.projectionMatrix); K.projInv.value.copy(cam.projectionMatrixInverse);
  K.blurMat.uniforms.uTexel.value.set(1 / pw, 1 / ph);
  const bg = S.scene.background, ov = S.scene.overrideMaterial, rt0 = r.getRenderTarget(), sun = S.sun.castShadow;
  const cc = r.getClearColor(new T.Color()), ca = r.getClearAlpha();
  // (12-07 review) the scene and the renderer are put back even if a render throws: a half-done pass left the normals
  // material on the scene and the AO target bound, and every later picture was broken until a reload (AO stays off then)
  try {
    S.scene.background = null; S.scene.overrideMaterial = K.nrm; S.sun.castShadow = false;
    r.setRenderTarget(K.nd); r.setClearColor(0x8080ff, 1); r.clear(); r.render(S.scene, cam);
    S.scene.background = bg; S.scene.overrideMaterial = ov; S.sun.castShadow = sun;
    K.quad.material = K.aoMat; r.setRenderTarget(K.raw); r.render(K.qScene, K.qCam);
    K.quad.material = K.blurMat; r.setRenderTarget(K.blur); r.render(K.qScene, K.qCam);
    AOU.tAO.value = K.blur.texture; AOU.res.value.set(pw, ph); AOU.projInv.value.copy(cam.projectionMatrixInverse); AOU.on.value = 1;
  } finally {
    S.scene.background = bg; S.scene.overrideMaterial = ov; S.sun.castShadow = sun;
    r.setRenderTarget(rt0); r.setClearColor(cc, ca);
  }
}

// ── drawing ─────────────────────────────────────────────────────────────────────────────────────────────────────
let _clayNow = null;
function useClay(id) { if (_clayNow !== id) { LIB.applyClay(id); _clayNow = id; } }

/** Render a built scene into the shared renderer at pw x ph device pixels; returns the renderer's canvas (copy it in
 *  the same task: the next render overwrites it). */
function renderRaw(sc, look, c, pw, ph, shadow, clay, byProp = false) {
  stage();
  useClay(clay);
  S.holder.clear();
  S.holder.add(sc.root);
  setLook(sc.root, look, shadow, byProp);
  fitShadow(sc.root, sc.unit || 1);
  const r = S.renderer;
  if (r.domElement.width !== pw || r.domElement.height !== ph) r.setSize(pw, ph, false);
  if (look === "depth") depthClamp();
  const cam = look === "depth" ? depthCamera(sc, c) : c.camera;
  underFill(c.camera);
  AOU.on.value = 0;
  if (look === "clay") aoPass(sc, cam, pw, ph);
  r.render(S.scene, cam);
  S.holder.remove(sc.root);
  return r.domElement;
}

/** Draw a state into a 2D canvas (the face, the editor's view): the canvas keeps its own size. A held camera `cHold`
 *  (the editor freezes it while a prop is dragged on the floor) is used as it is. */
export function drawInto(canvas, sc, st, look = st.look, cHold = null) {
  const w = canvas.width, h = canvas.height; if (w < 2 || h < 2) return null;
  let c = cHold;
  if (c) { c.camera.aspect = w / h; c.camera.updateProjectionMatrix(); }
  else c = cameraFor(sc, st.cam, w / h, st.shadow);
  const src = renderRaw(sc, look, c, w, h, st.shadow, st.clay, zoneByOf(st) === "prop");
  const x = canvas.getContext("2d");
  x.drawImage(src, 0, 0);
  return c;
}

/** The stored (relative) camera that puts a camera at the same place for a scene: after a prop moved, the view stays
 *  where it was instead of jumping to the new fit. c = { camera, target }. */
export function relCam(sc, c, aspect) {
  const off = c.camera.position.clone().sub(c.target), d = off.length();
  const az = Math.atan2(off.x, off.z) / D2R, el = Math.asin(Math.max(-1, Math.min(1, off.y / Math.max(1e-9, d)))) / D2R;
  const f = fitView(sc, az, el, aspect), b = viewBasis(az, el), dt = c.target.clone().sub(f.target);
  // the target's offset ALONG the view goes into the distance: dropping it slid the camera along its own axis after a
  // floor drag (46-319 mm, the other props jumped 17-55 px of 1024; the user saw a prop cut at the frame, 11-28)
  return { az, el, zoom: (d + dt.dot(b.d)) / f.dist, px: dt.dot(b.rt) / f.dist, py: dt.dot(b.up) / f.dist };
}

/** The Run's pictures, all drawn in ONE task (load-3d.md #10), then encoded. wants: {image, mask, depth, normal, zones}. */
export async function capture(sc, st, wants) {
  // (11-29 review 14) a LOST WebGL context (Chrome keeps 16 per page and drops the oldest) draws NOTHING: every pass came
  // out solid black (ctxloss_probe.js: mean 178 -> 0) and was uploaded and cached with no word. Say so instead: runState's
  // catch shows it on the face and uploads nothing, so the Run stops with a clear message
  if (stage().renderer.getContext().isContextLost()) throw new Error("the browser stopped drawing 3D (too many 3D views open at once); reload the page (F5) and Run again");
  const W = st.w, H = st.h, ss = Math.min(2, 3072 / Math.max(W, H));
  const pw = Math.round(W * ss), ph = Math.round(H * ss);
  const c = cameraFor(sc, st.cam, W / H, st.shadow);
  const out = {}, canv = {};
  const PASS = { image: "clay", mask: "mask", depth: "depth", normal: "normal", zones: "zones" };
  for (const name of Object.keys(PASS)) {
    if (!wants[name]) continue;
    const src = renderRaw(sc, PASS[name], c, pw, ph, st.shadow, st.clay, zoneByOf(st) === "prop");
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
    x.drawImage(src, 0, 0, W, H);
    canv[name] = cv;
  }
  for (const name of Object.keys(canv)) {
    out[name] = await new Promise((res, rej) => canv[name].toBlob((b) => (b ? res(b) : rej(new Error("the picture could not be encoded"))), "image/png"));
  }
  return { ...out, el: c.el };
}

// ── small pictures (library cards, presets, tiles, clay balls) ──────────────────────────────────────────────────
const _thumbs = new Map();
/** A prop at P, from its own default view, as a JPEG data URL (cached). */
export function thumb(id, P, w = 160, h = 200, clay = "grey") {
  const key = `${id}|${w}x${h}|${clay}|${JSON.stringify(P)}`;
  if (_thumbs.has(key)) return _thumbs.get(key);
  let url = "";
  try {
    const pr = LIB.PROPS[id], view = pr.view || [34, 13];
    const sc = buildScene({ objects: [{ id, preset: "", P, x: 0, z: 0, turn: 0, scale: 1 }] });
    const st = { cam: { az: view[0], el: view[1], zoom: 1, px: 0, py: 0 }, shadow: true, clay };
    const c = cameraFor(sc, st.cam, w / h, true);
    const src = renderRaw(sc, "clay", c, w * 2, h * 2, true, clay);
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const x = cv.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, w, h);
    url = cv.toDataURL("image/jpeg", 0.86);
    disposeTree(sc.root);
  } catch (e) { console.warn("[Pixaroma.Props] thumbnail", id, e); }
  _thumbs.set(key, url);
  if (_thumbs.size > 900) _thumbs.delete(_thumbs.keys().next().value);
  return url;
}
const _balls = new Map();
/** A clay look as a lit ball (the clay colour palette). */
export function clayBall(id, size = 76) {
  if (_balls.has(id)) return _balls.get(id);
  const T = THREE, g = new T.Group(), m = new T.Mesh(new T.SphereGeometry(0.5, 64, 48), LIB.MAT.clay);
  m.position.y = 0.5; m.userData.zone = "body"; g.add(m);
  const cam = new T.PerspectiveCamera(30, 1, 0.05, 50); cam.position.set(0.85, 1.35, 2.35); cam.lookAt(0, 0.46, 0); cam.updateMatrixWorld(true);
  const sc = { root: g, pts: [], box: new T.Box3().setFromObject(g) };
  const src = renderRaw(sc, "clay", { camera: cam, target: new T.Vector3(0, 0.46, 0) }, size * 2, size * 2, true, id);
  const cv = document.createElement("canvas"); cv.width = size; cv.height = size;
  cv.getContext("2d").drawImage(src, 0, 0, size, size);
  const url = cv.toDataURL("image/jpeg", 0.9);
  g.traverse((o) => o.geometry?.dispose());
  _balls.set(id, url);
  return url;
}
