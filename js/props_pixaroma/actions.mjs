// Props Pixaroma - edits of a state that the face and the editor share (pure: a state in, a new state out).
// They act on the SELECTED object (state.sel); the camera rules are the mock-up's: a new prop or preset is framed
// again (zoom 1, no pan), a prop that asks for its own view (a leaf lying flat) gets it, and leaving such a prop goes
// back to 3/4.
import { LIB, presetList, propValues } from "./engine.mjs";
import { catOf, liveCats } from "./browser.mjs";
import { clone, VIEWS } from "./state.mjs";

const Q = VIEWS.find((v) => v.id === "q");

export const selObj = (st) => st.objects[st.sel] || st.objects[0];

/** The index of the selected object's preset in its list (library presets, then My presets), or -1. */
export function presetIndex(st, mine) {
  const o = selObj(st), list = presetList(o.id, mine);
  return list.findIndex((p) => p.name === o.preset);
}
const near = (a, b) => (typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 1e-6 : a === b);
/** True when the selected object's values differ from its preset's. */
export function isEdited(st, mine) {
  const o = selObj(st), list = presetList(o.id, mine), p = list.find((x) => x.name === o.preset) || list[0];
  if (!p) return false;
  const P = propValues(o, mine);
  return Object.keys(LIB.PROPS[o.id].DEF).some((k) => !near(P[k], p.v[k]));
}

function refit(cam) { return { ...cam, zoom: 1, px: 0, py: 0 }; }

/** Put prop `id` in place of the selected object (same spot on the floor), at its first preset. `cat` = the category
 *  it was picked from (the arrows and the Category list); without one, the prop's first category counts. */
export function withProp(st0, id, cat) {
  const st = clone(st0), pr = LIB.PROPS[id];
  if (!pr) return st;
  const old = selObj(st), prevView = LIB.PROPS[old.id]?.view;
  const p0 = pr.PRESETS[0] || { name: "", v: pr.DEF };
  const { cat: _was, ...base } = old;   // `cat` first, in normalize's key order (editor.mjs compares JSON strings)
  st.objects[st.sel] = { ...(cat ? { cat } : {}), ...base, id, preset: p0.name, P: { ...p0.v } };
  let cam = refit(st.cam);
  if (pr.view) cam = { ...cam, az: pr.view[0], el: pr.view[1] };
  else if (prevView) cam = { ...cam, az: Q.az, el: Q.el };
  st.cam = st.objects.length === 1 ? cam : st.cam;
  return st;
}

/** The selected object takes preset number i of its list (wraps). */
export function withPreset(st0, i, mine) {
  const st = clone(st0), o = selObj(st), list = presetList(o.id, mine);
  if (!list.length) return st;
  const k = ((i % list.length) + list.length) % list.length;
  o.preset = list[k].name;
  o.P = { ...list[k].v };
  if (st.objects.length === 1) st.cam = refit(st.cam);
  return st;
}

/** The next / previous prop in the selected object's category. */
export function stepProp(st, dir) {
  const c = catOf(selObj(st)) || liveCats()[0];
  const i = Math.max(0, c.props.findIndex((p) => p[0] === selObj(st).id));
  return withProp(st, c.props[(i + dir + c.props.length) % c.props.length][0], c.id);
}
/** The first prop of the next / previous category. */
export function stepCat(st, dir) {
  const cats = liveCats(), cur = catOf(selObj(st));
  const i = Math.max(0, cats.findIndex((x) => x.id === cur?.id));
  const c = cats[(i + dir + cats.length) % cats.length];
  return withProp(st, c.props[0][0], c.id);
}
/** The first prop of category `catId`. */
export function withCat(st, catId) {
  const c = liveCats().find((x) => x.id === catId);
  return c ? withProp(st, c.props[0][0], c.id) : st;
}

/** A view button: its angle, framed again. */
export function withView(st0, id) {
  const v = VIEWS.find((x) => x.id === id), st = clone(st0);
  if (v) st.cam = { az: v.az, el: v.el, zoom: 1, px: 0, py: 0 };
  return st;
}
/** Which view button the camera sits on (framed, angle within half a degree), or null. */
export function viewOf(st) {
  const c = st.cam;
  if (Math.abs(c.zoom - 1) > 1e-3 || Math.abs(c.px) > 1e-3 || Math.abs(c.py) > 1e-3) return null;
  const v = VIEWS.find((x) => Math.abs(((x.az - c.az + 540) % 360) - 180) < 0.5 && Math.abs(x.el - c.el) < 0.5);
  return v ? v.id : null;
}
