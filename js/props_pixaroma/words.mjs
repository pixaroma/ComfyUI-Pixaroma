// Props Pixaroma - the scene in words: prop_text (what each prop is, and where it stands when there are several)
// and camera_text (the view, the height, how much of the scene fills the frame). The single-prop words are each
// prop's own words(P) from the library; the camera sentence is the mock-up's cameraWords.
import { LIB, THREE, PROP_COLOURS } from "./engine.mjs";
import { zoneByOf } from "./state.mjs";

// "A tall vase" -> "a tall vase" inside a sentence; an acronym or a name in capitals ("LED", "TV") stays
const lower1 = (s) => (s && /^[A-Z](?![A-Z])/.test(s) ? s[0].toLowerCase() + s.slice(1) : s || "");
const noDot = (s) => String(s || "").trim().replace(/\.$/, "");
const NUM = ["", "one", "two", "three", "four", "five", "six", "seven", "eight"];

/** A plural noun takes "are", not "is" ("the pliers are in front", 11-28). The head noun is before " of "
 *  (a chest of drawers is one thing); -ss / -us words are singular (glass, French press, cactus, abacus). */
export function isPlural(noun) {
  const head = String(noun || "").split(" of ")[0].trim().toLowerCase();
  return /s$/.test(head) && !/(ss|us)$/.test(head);
}

/** A tipped prop in words (12-06, the tilt sliders): nothing under 12 degrees from upright, "leans" up to 70, past
 *  that it lies. The angle is the prop's up axis against the vertical; the direction is the larger of the two tilts
 *  (forward / back is the prop's own front; sideways is not told left or right, that depends on the view). */
export function tiltWords(o) {
  const [f, s] = Array.isArray(o?.tilt) ? o.tilt : [0, 0], R = Math.PI / 180;
  const a = Math.acos(Math.min(1, Math.cos(f * R) * Math.cos(s * R))) / R;
  if (!(a >= 12)) return "";
  const pl = isPlural(o.noun || LIB.PROPS[o.id]?.noun), It = pl ? "They" : "It", its = pl ? "their" : "its";
  const lie = pl ? "lie" : "lies", lean = pl ? "lean" : "leans", side = Math.abs(s) >= Math.abs(f);
  if (a >= 70) return side ? `${It} ${lie} on ${its} side` : `${It} ${lie} tipped over onto ${its} ${f > 0 ? "front" : "back"}`;
  const deg = Math.round(a / 5) * 5;
  return `${It} ${lean} ${side ? "to one side" : f > 0 ? "forward" : "back"}, tilted about ${deg} degrees`;
}

function wordsOf(o) {
  let w;
  try { w = noDot(LIB.PROPS[o.id].words(o.P)); } catch (_e) { w = "a " + (LIB.PROPS[o.id]?.noun || "prop"); }
  const t = tiltWords(o);
  return t ? `${w}. ${t}` : w;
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
  const all = placesOf(sc, c);
  const supOf = (i) => objs[i].on ?? -1;
  // the props on the FLOOR get the place words, left to right; what stands on one is told right after it ("On top of
  // it, ..."), so a bottle on a podium is not "on the left" of its own podium (11-28)
  const pl = all.filter((p) => supOf(p.i) < 0).sort((a, b) => a.sx - b.sx);
  const n = pl.length;
  const pos = (k) => {
    if (n === 2) return k === 0 ? "On the left" : "On the right";
    if (n === 3) return ["On the left", "In the middle", "On the right"][k];
    return k === 0 ? "On the far left" : k === n - 1 ? "On the far right" : k < (n - 1) / 2 ? "Left of centre" : k > (n - 1) / 2 ? "Right of centre" : "In the middle";
  };
  const onTop = (i, depth = 0) => {
    const kids = all.filter((p) => supOf(p.i) === i).sort((a, b) => a.sx - b.sx);
    if (!kids.length || depth > 8) return "";
    const lead = depth ? `On top of the ${objs[i].noun || "prop"}` : "On top of it";
    const m = kids.length;
    const kpos = (k) => (m === 2 ? ["on the left", "on the right"][k] : m === 3 ? ["on the left", "in the middle", "on the right"][k]
      : k === 0 ? "on the far left" : k === m - 1 ? "on the far right" : k < (m - 1) / 2 ? "left of centre" : k > (m - 1) / 2 ? "right of centre" : "in the middle");
    // one sentence each (a prop's words are whole sentences: a list joined with ";" read badly)
    return kids.map((k, q) => (m === 1 ? ` ${lead}, ${lower1(wordsOf(objs[k.i]))}.` : ` ${q ? "Also " + lead.toLowerCase() : lead}, ${kpos(q)}, ${lower1(wordsOf(objs[k.i]))}.`)
      + onTop(k.i, depth + 1)).join("");
  };
  const parts = pl.map((p, k) => `${n === 1 ? wordsOf(objs[p.i]) : `${pos(k)}, ${lower1(wordsOf(objs[p.i]))}`}.${onTop(p.i)}`);
  // in front / behind: the nearest and the farthest when they are clearly apart
  const byDepth = [...pl].sort((a, b) => a.depth - b.depth);
  let depthNote = "";
  if (n >= 2 && byDepth[n - 1].depth - byDepth[0].depth > 0.35 * Math.max(0.5, byDepth[0].depth * 0.3)) {
    const near = byDepth[0], far = byDepth[n - 1];
    const nounOf = (p) => LIB.PROPS[objs[p.i].id]?.noun || "prop";
    // two props with the same noun are told apart by where they stand ("the bottle on the left"), or as the nearest /
    // farthest when they share a place word (six or more props)
    const same = nounOf(near) === nounOf(far);
    const pn = pos(pl.indexOf(near)).toLowerCase(), pf = pos(pl.indexOf(far)).toLowerCase();
    const named = (p, alt) => (!same ? nounOf(p) : pn !== pf ? `${nounOf(p)} ${p === near ? pn : pf}` : `${alt} ${nounOf(p)}`);
    // "is / are in front": "stands" read wrong for props lying flat (scissors, pliers, a hammer)
    depthNote = ` The ${named(near, "nearest")} ${isPlural(nounOf(near)) ? "are" : "is"} in front, the ${named(far, "farthest")} further back.`;
  }
  const total = objs.length, stacked = total - n;
  const Num = NUM[total] ? NUM[total][0].toUpperCase() + NUM[total].slice(1) : String(total);
  const opening = !stacked ? `${Num} props stand together on one floor.` : stacked === 1 ? `${Num} props, one standing on another.` : `${Num} props, some standing on others.`;
  return `${opening} ${parts.join(" ")}${depthNote}`;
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

/** The zones colours of the scene (the editor's legend). By prop: one colour per prop, named left to right with its
 *  place. By part: the prop's own note; with several different props, one line per prop ("The pliers: blue = ..."),
 *  the "Your prompt names them" example kept once at the end, so the same words do not repeat for every prop (11-28). */
export function zonesNote(sc, st = null, c = null) {
  const objs = sc.objs;
  if (!objs.length) return "";
  if (st && c && zoneByOf(st) === "prop" && objs.length > 1) {
    const pl = placesOf(sc, c).sort((a, b) => a.sx - b.sx), n = pl.length;
    const where = (k) => (n === 2 ? ["on the left", "on the right"][k] : n === 3 ? ["on the left", "in the middle", "on the right"][k]
      : k === 0 ? "far left" : k === n - 1 ? "far right" : k < (n - 1) / 2 ? "left of centre" : k > (n - 1) / 2 ? "right of centre" : "in the middle");
    const parts = pl.map((p, k) => `${PROP_COLOURS[p.i % PROP_COLOURS.length][0]} = the ${LIB.PROPS[objs[p.i].id]?.noun || "prop"} (${where(k)})`);
    return `Zones colours, one per prop: ${parts.join(", ")}. Your prompt names each one ("the red prop is ...").`;
  }
  // one line per different note; props that share a note share its line ("The pliers and the scissors: ...")
  const byNote = new Map();
  for (const o of objs) {
    // (12-07) a prop's zones note may follow its values (a "No stand" choice drops the stand's colour): zones(P)
    const z0 = LIB.PROPS[o.id]?.zones, noun = LIB.PROPS[o.id]?.noun || "prop";
    let z = z0;
    if (typeof z0 === "function") { try { z = z0(o.P || {}); } catch (_e) { z = ""; } }
    if (!z) continue;
    if (!byNote.has(z)) byNote.set(z, []);
    if (!byNote.get(z).includes(noun)) byNote.get(z).push(noun);
  }
  const notes = [...byNote.entries()];
  if (notes.length <= 1) return notes[0]?.[0] || "";
  let example = "";
  const lines = notes.map(([z, nouns]) => {
    const m = z.match(/\s*Your prompt names[^]*$/);
    if (m && !example) example = m[0].trim();
    const body = (m ? z.slice(0, m.index) : z).replace(/^\s*Zones colou?rs?:\s*/i, "").trim();
    const who = nouns.map((x) => "the " + x);
    return `${who.length > 1 ? who.slice(0, -1).join(", ") + " and " + who[who.length - 1] : who[0]}: ${body}`.replace(/^the/, "The");
  });
  return lines.join("\n") + (example ? "\n" + example : "");
}
