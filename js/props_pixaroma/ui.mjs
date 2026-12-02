// Props Pixaroma - the node face: a search box + Category / Prop / Preset pickers floated beside the nine output
// dots (Pose's band, UI#39), the view (drag = turn, right-drag = move, wheel = zoom, double-click = frame again),
// W / H with a swap, Shadow, the clay colour, and "Open editor" (the full-screen editor, editor.mjs).
//
// Conventions: #12 labelled number fields, #13 interaction states, #14 our own dark popups, #20 drags with pointer
// capture AND the buttons-up guard, #27 popups follow the canvas zoom, #31 a drag or an async commit calls
// notifyGraphChanged, #35 every fixed row declares flex-shrink 0, #37 the canvas never sizes its own box, #44 fields
// pass ComfyUI's own shortcuts on.
import { ACC, applyAccent } from "../shared/node_settings.mjs";
import { notifyGraphChanged } from "../shared/graph_changed.mjs";
import { passComfyShortcut } from "../shared/text_shortcuts.mjs";
import { canvasBackingScale, isVueNodes } from "../shared/nodes2.mjs";
import { PROP_KEY, SIZE_MIN, SIZE_MAX, stateOf, normalize } from "./state.mjs";
import { LIB, loadEngine, engineReady, buildScene, drawInto, disposeTree, presetList, minEl, clayBall, propOf } from "./engine.mjs";
import { listPopup, closePopup, showPopup, popupFor } from "./popups.mjs";
import { openLibraryWindow, propInfo, liveCats, catOf, pushRecent } from "./browser.mjs";
import { selObj, presetIndex, isEdited, withProp, withPreset, stepProp, stepCat, withCat } from "./actions.mjs";
import { getMine, addMine, deleteMine } from "./mypresets.mjs";
import { settleObject } from "./scene.mjs";

const ROOT = "pix-pps-root";
export const VP_MIN = 150;
// fixed rows: size 26, open 28; two 6px gaps; 2 + 8 padding (the pickers float in the slot band)
export const WIDGET_MIN_H = 26 + 28 + 2 * 6 + 10 + VP_MIN;

// The search + three pickers (4 x 24 + 3 x 6 = 114 px) float UP beside the NINE output dots, centred on them. Pose
// measured six outputs (rows centred -122 .. -22 above the root in Classic, -114 .. -14 in Nodes 2.0, 20 px apart);
// nine rows add three pitches above: -182 .. -22 / -174 .. -14, centres -102 / -94, so the block starts at -159 /
// -151 (re-measured on the node: props.md #4). The right edge stays clear of "camera_text" (86 / 77 px, Pose).
const BAND_TOP = -159;
const BAND_TOP_VUE = -151;
const BAND_RSV_R = 86;
const BAND_RSV_R_VUE = 77;

let _cssDone = false;
// This CSS lives in a JS template literal: a backtick anywhere inside it, even in a comment, ends the literal (#35).
function injectCSS() {
  if (_cssDone) return;
  _cssDone = true;
  const F = "ui-sans-serif,system-ui,sans-serif";
  const css = `
.${ROOT}{position:relative;box-sizing:border-box;width:100%;flex:1 1 0;min-height:0;color:#ddd;font:11px ${F};}
.${ROOT} .pix-pps-inner{position:absolute;inset:0;box-sizing:border-box;display:flex;flex-direction:column;gap:6px;padding:2px 8px 8px;overflow:hidden;}
.${ROOT} .pix-pps-band{position:absolute;left:8px;right:${BAND_RSV_R}px;display:flex;flex-direction:column;gap:6px;z-index:3;}
.${ROOT} .pix-pps-q{flex:0 0 auto;height:24px;box-sizing:border-box;display:flex;align-items:center;gap:6px;background:#1d1d1d;border:1px solid #444;border-radius:4px;padding:0 8px;}
.${ROOT} .pix-pps-q:focus-within{border-color:${ACC};}
.${ROOT} .pix-pps-q .ic{flex:0 0 auto;color:${ACC};font-size:12px;line-height:1;}
.${ROOT} .pix-pps-q input{flex:1;min-width:0;width:40px;margin:0;padding:0;background:none;border:none;outline:none;color:#e0e0e0;font:11px ${F};}
.${ROOT} .pix-pps-pick{display:flex;gap:4px;align-items:stretch;flex:0 0 auto;height:24px;}
.${ROOT} .pix-pps-nav{flex:0 0 auto;width:24px;box-sizing:border-box;padding:0;margin:0;background:#1d1d1d;border:1px solid #444;border-radius:4px;color:${ACC};font:700 10px ${F};cursor:pointer;display:flex;align-items:center;justify-content:center;user-select:none;}
.${ROOT} .pix-pps-nav:hover{border-color:${ACC};}
.${ROOT} .pix-pps-dd{flex:1;min-width:0;box-sizing:border-box;margin:0;padding:0 8px;background:#1d1d1d;border:1px solid #444;border-radius:4px;color:#ccc;font:11px ${F};cursor:pointer;display:flex;align-items:center;gap:8px;user-select:none;text-align:left;}
.${ROOT} .pix-pps-dd:hover{border-color:${ACC};color:#ddd;}
.${ROOT} .pix-pps-dd .lb{flex:0 0 46px;color:${ACC};}
.${ROOT} .pix-pps-dd .name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.${ROOT} .pix-pps-dd .ed{flex:0 0 auto;color:#999;font-size:10px;}
.${ROOT} .pix-pps-dd .arrow{flex:0 0 auto;color:${ACC};font-size:12px;line-height:1;}
.${ROOT} .pix-pps-vp{position:relative;flex:1 1 0;min-height:${VP_MIN}px;box-sizing:border-box;border:1px solid #444;border-radius:4px;overflow:hidden;background:#1e1e1e;cursor:grab;touch-action:none;outline:none;}
.${ROOT} .pix-pps-vp.dragging{cursor:grabbing;}
.${ROOT} .pix-pps-vp canvas{position:absolute;display:block;}
.${ROOT} .pix-pps-msg{position:absolute;left:0;right:0;bottom:8px;display:flex;justify-content:center;pointer-events:none;}
.${ROOT} .pix-pps-msg span{background:rgba(0,0,0,.6);color:#ddd;border-radius:4px;padding:3px 8px;font-size:11px;}
.${ROOT} .pix-pps-msg.bad span{color:#e8826f;}
.${ROOT} .pix-pps-msg:empty{display:none;}
.${ROOT} .pix-pps-size{display:flex;gap:5px;flex:0 0 auto;height:26px;}
.${ROOT} .pix-pps-num{flex:1 1 0;min-width:0;box-sizing:border-box;display:flex;align-items:center;gap:6px;background:#1d1d1d;border:1px solid #444;border-radius:4px;padding:0 8px;cursor:text;}
.${ROOT} .pix-pps-num:focus-within{border-color:${ACC};}
.${ROOT} .pix-pps-num .lb{flex:0 0 auto;color:${ACC};}
.${ROOT} .pix-pps-num input{flex:1 1 auto;min-width:0;width:34px;margin:0;padding:0;background:none;border:none;outline:none;text-align:right;color:${ACC};font:12px ${F};}
.${ROOT} .pix-pps-btn{flex:0 0 auto;box-sizing:border-box;margin:0;padding:0 8px;background:#1d1d1d;border:1px solid #444;border-radius:4px;color:#aaa;font:11px ${F};cursor:pointer;display:flex;align-items:center;justify-content:center;gap:5px;white-space:nowrap;}
.${ROOT} .pix-pps-btn:hover{border-color:${ACC};color:#ddd;}
.${ROOT} .pix-pps-btn.on{background:${ACC};border-color:${ACC};color:#fff;}
.${ROOT} .pix-pps-btn.swap{width:26px;padding:0;font-size:13px;color:#ccc;}
.${ROOT} .pix-pps-btn .sw{width:12px;height:12px;border-radius:50%;border:1px solid rgba(255,255,255,.35);}
.${ROOT} .pix-pps-open{flex:0 0 auto;height:28px;box-sizing:border-box;margin:0;background:${ACC};border:1px solid ${ACC};border-radius:4px;color:#fff;font:600 12px ${F};cursor:pointer;}
.${ROOT} .pix-pps-open:hover{filter:brightness(1.08);}
`;
  const s = document.createElement("style");
  s.textContent = css;
  document.head.appendChild(s);
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

// ── the state ───────────────────────────────────────────────────────────────
/** Write a whole new state, then show it. commit = a finished user action (one undo step). */
export function putState(node, st, commit = true) {
  node.properties = node.properties || {};
  node.properties[PROP_KEY] = normalize(st);
  renderFace(node);
  if (commit) notifyGraphChanged();
}
export function setState(node, patch, commit = true) { putState(node, { ...stateOf(node), ...patch }, commit); }

// ── the pickers ─────────────────────────────────────────────────────────────
function buildPicker(node, key, label, onPrev, onNext, onOpen) {
  const row = el("div", "pix-pps-pick");
  const prev = el("button", "pix-pps-nav", "◀");
  const next = el("button", "pix-pps-nav", "▶");
  prev.type = next.type = "button";
  prev.title = `Previous ${label.toLowerCase()}`; next.title = `Next ${label.toLowerCase()}`;
  prev.setAttribute("aria-label", prev.title); next.setAttribute("aria-label", next.title);
  const dd = el("button", "pix-pps-dd");
  dd.type = "button";
  const ed = el("span", "ed", "");
  dd.append(el("span", "lb", label), el("span", "name", ""), ed, el("span", "arrow", "▼"));
  prev.addEventListener("click", () => withLib(node, onPrev));
  next.addEventListener("click", () => withLib(node, onNext));
  dd.addEventListener("click", () => withLib(node, () => onOpen(dd)));
  row.append(prev, dd, next);
  return { row, dd, ed };
}
/** Run fn once the library is loaded (the first click on a fresh page may come before it). */
function withLib(node, fn) {
  if (engineReady()) { fn(); return; }
  setMsg(node, "Loading the props library ...");
  loadEngine().then(() => { setMsg(node, ""); fn(); }).catch((e) => setMsg(node, `The props library could not load: ${e?.message || e}`, true));
}

function openCats(node, anchor) {
  const st = stateOf(node), cur = catOf(selObj(st))?.id, cats = liveCats();
  const groups = LIB.GROUPS.map(([gid, gname]) => ({
    title: gname,
    items: cats.filter((c) => c.grp === gid).map((c) => ({ label: c.name, count: c.props.length, on: c.id === cur,
      onPick: () => pickState(node, withCat(stateOf(node), c.id)) })),
  })).filter((g) => g.items.length);
  listPopup(anchor, groups, { minWidth: 240, maxHeight: 420 });
}
function openProps(node, query = "") {
  closePopup();
  const st = stateOf(node);
  openLibraryWindow({
    current: () => selObj(stateOf(node)).id,
    clay: () => stateOf(node).clay,
    startCat: catOf(selObj(st))?.id,
    query,
    onPick: (id, cat) => pickState(node, withProp(stateOf(node), id, cat)),
    onPickPreset: (id, i, cat) => pickState(node, withPreset(withProp(stateOf(node), id, cat), i, getMine())),
  });
  void st;
}
function openPresets(node, anchor) {
  const st = stateOf(node), o = selObj(st), mine = getMine(), list = presetList(o.id, mine);
  const cur = presetIndex(st, mine), pr = propOf(o.id);
  const lib = { title: "Presets", items: [] }, my = { title: "My presets", items: [] };
  list.forEach((p, i) => {
    const it = { label: p.name, on: i === cur, onPick: () => pickState(node, withPreset(stateOf(node), i, getMine())) };
    if (p.mine) { it.onDelete = () => { deleteMine(o.id, p.name); renderFace(node); }; my.items.push(it); } else lib.items.push(it);
  });
  my.items.push({ label: `+ Save this ${pr.noun} as a preset`, add: true, keepOpen: true, onPick: (row) => saveBar(node, row) });
  listPopup(anchor, [lib, my], { minWidth: 230, maxHeight: 420 });
}
function saveBar(node, row) {
  const pop = row.parentElement;
  if (!pop || pop.querySelector(".savebar")) return;
  const bar = el("div", "savebar");
  const inp = el("input"); inp.type = "text"; inp.maxLength = 40; inp.placeholder = "Name your preset";
  inp.setAttribute("aria-label", "Preset name");
  const ok = el("button", null, "Save"); ok.type = "button";
  const go = () => {
    const st = stateOf(node), o = selObj(st), P = { ...o.P };
    const name = addMine(o.id, inp.value, P);
    closePopup();
    const s2 = JSON.parse(JSON.stringify(st)); s2.objects[s2.sel].preset = name;
    putState(node, s2);
  };
  ok.addEventListener("click", go);
  inp.addEventListener("keydown", (e) => {
    if (passComfyShortcut(e, inp)) return;
    e.stopPropagation();
    if (e.key === "Enter") go();
    if (e.key === "Escape") closePopup();
  });
  bar.append(inp, ok);
  row.after(bar);
  row.remove();
  setTimeout(() => inp.focus(), 0);
}
function pickState(node, st) {
  pushRecent(selObj(st).id);
  // with several props, a new prop / preset picked here may be bigger than the old one: push it clear, as the editor
  // does (11-28: a bottle changed into a sofa on the face stood inside its neighbours)
  if (st.objects.length > 1 && engineReady()) settleObject(st, st.sel, getMine());
  putState(node, st);
}

// ── the size fields ──────────────────────────────────────────────────────────
function buildNum(node, key, label) {
  const box = el("label", "pix-pps-num");
  const input = el("input");
  input.type = "text";
  input.inputMode = "numeric";
  input.setAttribute("aria-label", key === "w" ? "Picture width" : "Picture height");
  box.title = `${key === "w" ? "Width" : "Height"} of the picture, ${SIZE_MIN} to ${SIZE_MAX} (a step of 8). Arrow keys step 8, Shift 64.`;
  box.append(el("span", "lb", label), input);
  const commit = () => {
    const v = parseInt(input.value, 10);
    if (Number.isFinite(v) && v !== stateOf(node)[key]) setState(node, { [key]: v });
    else renderFace(node, true);
  };
  input.addEventListener("keydown", (e) => {
    if (passComfyShortcut(e, input, { blur: true })) return;
    e.stopPropagation();
    if (e.key === "Enter") { input.blur(); return; }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const d = (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 64 : 8);
      setState(node, { [key]: (parseInt(input.value, 10) || stateOf(node)[key]) + d });
      input.value = String(stateOf(node)[key]);
    }
  });
  input.addEventListener("blur", commit);
  return { box, input };
}

function openClay(node, anchor) {
  if (popupFor(anchor)) { closePopup(); return; }
  const pop = el("div", "mats");
  pop.setAttribute("role", "listbox"); pop.setAttribute("aria-label", "Clay colour");
  const cur = stateOf(node).clay;
  for (const L of LIB.CLAY_LOOKS) {
    const b = el("button", "mt" + (L.id === cur ? " on" : ""));
    b.type = "button"; b.setAttribute("role", "option"); b.setAttribute("aria-selected", String(L.id === cur));
    const im = el("img"); im.alt = ""; im.src = clayBall(L.id);
    b.append(im, el("span", null, L.name));
    b.addEventListener("click", () => { closePopup(); setState(node, { clay: L.id }); });
    pop.appendChild(b);
  }
  applyAccent(pop, node);
  showPopup(pop, anchor, { minWidth: 120, maxHeight: 520 });
}

// ── the face ─────────────────────────────────────────────────────────────────
export function buildFace(node, onOpenEditor) {
  injectCSS();
  const root = el("div", ROOT);
  const inner = el("div", "pix-pps-inner");
  const band = el("div", "pix-pps-band");
  root.append(band, inner);

  const q = el("label", "pix-pps-q");
  q.title = "Search the props library (bottle, chair, rock, lamp ...). Enter or a click opens the library.";
  const qi = el("input"); qi.type = "search"; qi.placeholder = "Search props: chair, pot, rock ..."; qi.spellcheck = false;
  qi.setAttribute("aria-label", "Search props");
  q.append(el("span", "ic", "⌕"), qi);
  qi.addEventListener("keydown", (e) => {
    if (passComfyShortcut(e, qi)) return;
    e.stopPropagation();
    if (e.key === "Enter") { const v = qi.value; qi.value = ""; withLib(node, () => openProps(node, v)); }
  });
  qi.addEventListener("input", () => {
    if (qi.value.trim().length >= 2) { const v = qi.value; qi.value = ""; qi.blur(); withLib(node, () => openProps(node, v)); }
  });
  band.appendChild(q);

  const cat = buildPicker(node, "cat", "Category", () => pickState(node, stepCat(stateOf(node), -1)),
    () => pickState(node, stepCat(stateOf(node), 1)), (dd) => openCats(node, dd));
  const prop = buildPicker(node, "prop", "Prop", () => pickState(node, stepProp(stateOf(node), -1)),
    () => pickState(node, stepProp(stateOf(node), 1)), () => openProps(node));
  const pre = buildPicker(node, "pre", "Preset", () => { const s = stateOf(node), m = getMine(); pickState(node, withPreset(s, Math.max(0, presetIndex(s, m)) - 1, m)); },
    () => { const s = stateOf(node), m = getMine(); pickState(node, withPreset(s, presetIndex(s, m) + 1, m)); }, (dd) => openPresets(node, dd));
  band.append(cat.row, prop.row, pre.row);

  const vp = el("div", "pix-pps-vp");
  vp.title = "Drag to turn round the prop, right-drag to move it in the frame, the wheel zooms, double-click frames it again.";
  vp.tabIndex = -1;
  vp.setAttribute("data-capture-wheel", "true");   // Nodes 2.0 hands the wheel to a FOCUSED element only (load-3d.md #8)
  const canvas = el("canvas");
  const msg = el("div", "pix-pps-msg");
  vp.append(canvas, msg);
  inner.appendChild(vp);

  const size = el("div", "pix-pps-size");
  const w = buildNum(node, "w", "W");
  const h = buildNum(node, "h", "H");
  const swap = el("button", "pix-pps-btn swap", "⇄");
  swap.type = "button"; swap.title = "Swap width and height (portrait / landscape)"; swap.setAttribute("aria-label", swap.title);
  swap.addEventListener("click", () => { const s = stateOf(node); setState(node, { w: s.h, h: s.w }); });
  const shadow = el("button", "pix-pps-btn", "Shadow");
  shadow.type = "button"; shadow.title = "The soft shadow on the ground (off = the prop alone, for clean cut-outs)";
  shadow.addEventListener("click", () => setState(node, { shadow: !stateOf(node).shadow }));
  const clay = el("button", "pix-pps-btn");
  clay.type = "button"; clay.title = "The clay colour of the image output";
  const sw = el("span", "sw");
  clay.append(sw);
  clay.setAttribute("aria-label", "Clay colour");
  clay.addEventListener("click", () => withLib(node, () => openClay(node, clay)));
  size.append(w.box, swap, h.box, shadow, clay);
  inner.appendChild(size);

  const open = el("button", "pix-pps-open", "Open editor");
  open.type = "button";
  open.title = "The full-screen editor: every prop with pictures, all the sliders, presets, views, and more props on one floor.";
  open.addEventListener("click", () => withLib(node, () => onOpenEditor?.(node)));
  inner.appendChild(open);

  installOrbit(node, vp);
  node._pixPpsEls = { root, band, q: qi, cat, prop, pre, vp, canvas, msg, w: w.input, h: h.input, shadow, clay, sw, open };
  placeBand(node);
  return root;
}

// ── the view: turn, move, zoom ───────────────────────────────────────────────
const TAN = Math.tan(17 * Math.PI / 180);
function installOrbit(node, vp) {
  let drag = null;
  vp.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); });
  vp.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.button !== 2) return;
    e.preventDefault();
    e.stopPropagation();
    try { vp.focus({ preventScroll: true }); } catch (_e) { /* old browser */ }
    const st = stateOf(node);
    drag = { x: e.clientX, y: e.clientY, cam: { ...st.cam }, pan: e.button === 2 || e.shiftKey, moved: false, h: vp.clientHeight || 200 };
    try { vp.setPointerCapture(e.pointerId); } catch (_e) { /* old browser */ }
    vp.classList.add("dragging");
  });
  vp.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (!(e.buttons & 3)) { end(); return; }   // the button came up outside the window (#20)
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
    const c = { ...drag.cam };
    // screen px over the view's own height, so the same drag does the same at any canvas zoom
    const k = vp.getBoundingClientRect().height / Math.max(1, drag.h);
    if (drag.pan) {
      const s = 2 * TAN * c.zoom / Math.max(1, drag.h) / k;
      c.px = drag.cam.px - dx * s;
      c.py = drag.cam.py + dy * s;
    } else {
      c.az = drag.cam.az - dx / k * 0.5;
      c.el = Math.min(89, Math.max(node._pixPpsMinEl ?? -89, drag.cam.el + dy / k * 0.35));
    }
    setState(node, { cam: c }, false);
  });
  const end = () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    vp.classList.remove("dragging");
    if (moved) notifyGraphChanged();
  };
  vp.addEventListener("pointerup", end);
  vp.addEventListener("pointercancel", end);
  vp.addEventListener("dblclick", (e) => {
    e.preventDefault(); e.stopPropagation();
    const c = stateOf(node).cam;
    setState(node, { cam: { ...c, zoom: 1, px: 0, py: 0 } });
  });
  let wheelT = 0;
  vp.addEventListener("wheel", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const c = stateOf(node).cam;
    const z = Math.min(20, Math.max(0.05, c.zoom * Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * 0.0022)));
    setState(node, { cam: { ...c, zoom: z } }, false);
    clearTimeout(wheelT);
    wheelT = setTimeout(() => notifyGraphChanged(), 400);
  }, { passive: false });
}

/** Put the picker band level with the output rows of the renderer in use (call again on a renderer flip). */
export function placeBand(node) {
  const band = node?._pixPpsEls?.band;
  if (!band) return;
  band.style.top = (isVueNodes() ? BAND_TOP_VUE : BAND_TOP) + "px";
  band.style.right = (isVueNodes() ? BAND_RSV_R_VUE : BAND_RSV_R) + "px";
}

/** Show the state: pickers, buttons, fields (a field being typed in is left alone), then a redraw. */
export function renderFace(node, force = false) {
  const els = node._pixPpsEls;
  if (!els) return;
  const st = stateOf(node);
  for (const k of ["w", "h"]) if (force || document.activeElement !== els[k]) els[k].value = String(st[k]);
  els.shadow.classList.toggle("on", st.shadow);
  els.shadow.setAttribute("aria-pressed", String(st.shadow));
  if (engineReady()) {
    const o = selObj(st), info = propInfo(o.id), cat = catOf(o) || info?.cat, mine = getMine();
    const idx = presetIndex(st, mine), list = presetList(o.id, mine);
    const name = (dd, text, title) => { dd.querySelector(".name").textContent = text; dd.title = title; };
    name(els.cat.dd, cat?.name || "", `Category: ${cat?.name}. Click for the list; the arrows step through it.`);
    // a prop this install lacks (a workflow from a newer Pixaroma): say so in the same fixed-height control (UI#43)
    if (LIB.PROPS[o.id]) name(els.prop.dd, info?.name || o.id, `Prop: ${info?.name}. Click for the library with pictures; the arrows step through this category.`);
    else name(els.prop.dd, `${o.id} (update Pixaroma)`, `This prop comes from a newer Pixaroma: update it to see it. Until then it is drawn as a bottle.`);
    const pn = idx >= 0 ? list[idx].name : (o.preset || list[0]?.name || "");
    name(els.pre.dd, pn, `Preset: ${pn}. Click for the list (and your own presets); the arrows step through it.`);
    els.pre.ed.textContent = isEdited(st, mine) ? "edited" : "";
    const L = LIB.clayLook(st.clay);
    els.sw.style.background = "#" + new LIB.THREE.Color(L.c).getHexString();
    els.clay.title = `Clay colour: ${L.name}`;
    els.clay.setAttribute("aria-label", `Clay colour: ${L.name}`);
    if (st.objects.length > 1) els.pre.dd.title += ` (the selected prop, ${st.sel + 1} of ${st.objects.length})`;
  }
  requestDraw(node);
}

// ── drawing (batched to one frame; the first draw loads the library) ──────────
export function requestDraw(node) {
  if (node._pixPpsRaf) return;
  node._pixPpsRaf = requestAnimationFrame(() => { node._pixPpsRaf = 0; draw(node); });
}

/** The node's built scene, rebuilt only when its objects change (a camera drag never rebuilds). */
export function sceneOf(node, st) {
  const key = JSON.stringify(st.objects) + "|" + JSON.stringify(getMine()[selObj(st).id] || []);
  const c = node._pixPpsScene;
  if (c && c.key === key) return c.sc;
  if (c) disposeTree(c.sc.root);
  const sc = buildScene(st, getMine());
  node._pixPpsScene = { key, sc };
  return sc;
}
export function dropScene(node) {
  if (node._pixPpsScene) disposeTree(node._pixPpsScene.sc.root);
  node._pixPpsScene = null;
}

async function draw(node) {
  const els = node._pixPpsEls;
  if (!els || !els.canvas.isConnected) return;
  if (!engineReady()) {
    setMsg(node, "Loading the props library ...");
    try { await loadEngine(); } catch (e) { setMsg(node, `The props library could not load: ${e?.message || e}`, true); return; }
    if (!node._pixPpsEls) return;
    setMsg(node, "");
    renderFace(node);
    return;
  }
  const st = stateOf(node);
  const cw = els.vp.clientWidth, ch = els.vp.clientHeight;
  if (cw < 4 || ch < 4) return;
  // the picture's own frame (W : H) inside the view, letterboxed
  let fw = cw, fh = cw * st.h / st.w;
  if (fh > ch) { fh = ch; fw = ch * st.w / st.h; }
  fw = Math.floor(fw); fh = Math.floor(fh);
  const s = canvasBackingScale(fw, fh);
  const W = Math.max(4, Math.round(fw * s)), H = Math.max(4, Math.round(fh * s));
  if (els.canvas.width !== W) els.canvas.width = W;
  if (els.canvas.height !== H) els.canvas.height = H;
  Object.assign(els.canvas.style, { width: fw + "px", height: fh + "px", left: Math.round((cw - fw) / 2) + "px", top: Math.round((ch - fh) / 2) + "px" });
  try {
    const sc = sceneOf(node, st);
    const c = drawInto(els.canvas, sc, st);
    node._pixPpsMinEl = st.shadow && c ? minEl(c.target.y, c.dist) : -89;
    if (els.msg.classList.contains("bad")) setMsg(node, "");
  } catch (e) {
    console.warn("[Pixaroma.Props] the view could not be drawn", e);
    setMsg(node, `The view could not be drawn: ${e?.message || e}`, true);
  }
}

export function setMsg(node, text, bad = false) {
  const m = node._pixPpsEls?.msg;
  if (!m) return;
  m.textContent = "";
  m.classList.toggle("bad", !!bad);
  if (text) m.appendChild(el("span", null, text));
}

export function destroyFace(node) {
  closePopup();
  try { cancelAnimationFrame(node._pixPpsRaf); } catch (_e) { /* none */ }
  node._pixPpsRaf = 0;
  dropScene(node);
  node._pixPpsEls = null;
}
