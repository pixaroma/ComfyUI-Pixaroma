// Props Pixaroma - the scene in words: prop_text (what each prop is, and where it stands when there are several)
// and camera_text (the view, the height, how much of the scene fills the frame). The single-prop words are each
// prop's own words(P) from the library; the camera sentence is the mock-up's cameraWords.
import { LIB, THREE } from "./engine.mjs";

// "A tall vase" -> "a tall vase" inside a sentence; an acronym or a name in capitals ("LED", "TV") stays
const lower1 = (s) => (s && /^[A-Z](?![A-Z])/.test(s) ? s[0].toLowerCase() + s.slice(1) : s || "");
const noDot = (s) => String(s || "").trim().replace(/\.$/, "");
const NUM = ["", "one", "two", "three", "four", "five", "six", "seven", "eight"];

function wordsOf(o) {
  try { return noDot(LIB.PROPS[o.id].words(o.P)); } catch (_e) { return "a " + (LIB.PROPS[o.id]?.noun || "prop"); }
}

/** Where each object sits in the picture, left to right, from the camera c (cameraFor's result). */
function placesOf(sc, c) {
  const T = THREE, out = [];
  const cam = c.camera, w = new T.Vector3();
  sc.root.children.forEach((h, i) => {
    const b = new T.Box3().setFromObject(h, true);
    b.getCenter(w);
    const p = w.clone().project(cam);
    out.push({ i, sx: p.x, depth: w.distanceTo(cam.position), top: b.max.y, bot: b.min.y, box: b });
  });
  return out;
}

/** prop_text for a built scene. */
export function propText(sc, c) {
  const objs = sc.objs;
  if (!objs.length) return "";
  if (objs.length === 1) return wordsOf(objs[0]) + ".";
  const pl = placesOf(sc, c).sort((a, b) => a.sx - b.sx);
  const n = pl.length;
  const pos = (k) => {
    if (n === 2) return k === 0 ? "On the left" : "On the right";
    if (n === 3) return ["On the left", "In the middle", "On the right"][k];
    return k === 0 ? "On the far left" : k === n - 1 ? "On the far right" : k < (n - 1) / 2 ? "Left of centre" : k > (n - 1) / 2 ? "Right of centre" : "In the middle";
  };
  const parts = pl.map((p, k) => {
    let s = `${pos(k)}, ${lower1(wordsOf(objs[p.i]))}`;
    // standing ON another object (its base above the floor, inside the other's footprint)
    if (p.bot > 0.02) {
      const under = pl.find((q) => q !== p && q.top <= p.bot + 0.03 && q.box.min.x < p.box.max.x && q.box.max.x > p.box.min.x && q.box.min.z < p.box.max.z && q.box.max.z > p.box.min.z);
      if (under) s += `, standing on the ${LIB.PROPS[objs[under.i].id]?.noun || "prop"}`;
    }
    return s + ".";
  });
  // in front / behind: the nearest and the farthest when they are clearly apart
  const byDepth = [...pl].sort((a, b) => a.depth - b.depth);
  let depthNote = "";
  if (n >= 2 && byDepth[n - 1].depth - byDepth[0].depth > 0.35 * Math.max(0.5, byDepth[0].depth * 0.3)) {
    depthNote = ` The ${LIB.PROPS[objs[byDepth[0].i].id]?.noun || "prop"} stands in front, the ${LIB.PROPS[objs[byDepth[n - 1].i].id]?.noun || "prop"} further back.`;
  }
  return `${NUM[n] ? NUM[n][0].toUpperCase() + NUM[n].slice(1) : n} props stand together on one floor. ${parts.join(" ")}${depthNote}`;
}

/** camera_text: the mock-up's sentence. el = the elevation after the floor stop; zoom = distance / fitted distance. */
export function cameraText(sc, cam, el) {
  const a = ((cam.az % 360) + 360) % 360;
  const noun = sc.objs.length === 1 ? (LIB.PROPS[sc.objs[0].id]?.noun || "prop") : "group of props";
  const side = a < 20 || a > 340 ? "A front view" : (a < 70 || a > 290) ? "A three-quarter view" : (a < 110 || a > 250) ? "A side view" : (a < 160 || a > 200) ? "A three-quarter view from behind" : "A view from behind";
  const ht = el > 60 ? "from directly above" : el > 25 ? "from above" : el > 8 ? "from slightly above" : el > -2 ? "at eye level" : el > -25 ? "from slightly below" : el > -60 ? "from below, looking up at it" : "from directly below, showing its underside";
  const z = cam.zoom;
  const fr = z < 0.7 ? `a close-up, part of the ${noun} out of the frame` : z > 1.6 ? `the ${noun} small in the frame` : `the whole ${noun} in the frame`;
  return `${side} ${ht}, ${fr}.`;
}

/** The zones colours of the scene's props, one line per different note (for the face / editor and the help). */
export function zonesNote(sc) {
  const seen = new Set(), out = [];
  for (const o of sc.objs) { const z = LIB.PROPS[o.id]?.zones; if (z && !seen.has(z)) { seen.add(z); out.push(z); } }
  return out.join("\n");
}
