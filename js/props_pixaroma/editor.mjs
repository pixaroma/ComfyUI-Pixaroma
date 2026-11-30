// Props Pixaroma - THE FULL-SCREEN EDITOR (the user 11-27 08:17: "Yes, build it"). The framework's chrome (logo,
// Undo / Redo, the red Close, Help, the orange Save); LEFT the scene (+ Add object) and the library; MIDDLE the big
// view, the views / looks / size bar and the presets as pictures; RIGHT the sliders and the prompt text
// (editor_panel.mjs). It edits a WORKING COPY: Save writes it to the node (one graph undo step), Close leaves the node
// as it was. ComfyUI's own Ctrl+Z is held off with installGraphUndoGuard while it is open (graph-undo-guard.md).
import { createEditorLayout } from "../framework/index.mjs";
import { installGraphUndoGuard } from "../shared/graph_undo_guard.mjs";
import { pixConfirm } from "../shared/confirm_dialog.mjs";
import { notifyGraphChanged } from "../shared/graph_changed.mjs";
import { stateOf, normalize, clone, VIEWS, LOOKS, LOOK_LABEL, SIZE_MIN, SIZE_MAX, MAX_OBJECTS, PROP_KEY, zoneByOf } from "./state.mjs";
import { LIB, THREE, buildScene, disposeTree, drawInto, cameraFor, relCam, capture, presetList, clayBall, minEl } from "./engine.mjs";
import { propText, cameraText, zonesNote } from "./words.mjs";
import { createLibraryBrowser, lazyThumb, propInfo, pushRecent } from "./browser.mjs";
import { selObj, presetIndex, withProp, withView, viewOf } from "./actions.mjs";
import { getMine, deleteMine } from "./mypresets.mjs";
import { renderPanel, glideTo, stopGlide } from "./editor_panel.mjs";
import { addObject, settleObject, placeObject, dependents, footprint, footprintArea, pickObject, topHit, planePoint } from "./scene.mjs";
import { injectEditorCSS } from "./editor_css.mjs";
import { showPopup, closePopup, popupFor, popupOpen } from "./popups.mjs";
import { renderFace } from "./ui.mjs";

const HELP = `
<p><b>Left</b>: your scene and the library. Click a prop to put it in place of the selected one. <b>+ Add object</b>
puts a copy of the selected prop beside the others (never inside them); then click another prop in the library to change it.</p>
<p><b>The view</b>: drag to turn round, right-drag (or Shift + drag) to move the frame, the wheel zooms, a double-click
frames everything again. With several props, drag a prop to move it on the floor: it slides round the others.
<b>Ctrl + drag</b> a prop turns it.</p>
<p><b>Right</b>: the sliders. A preset glides the sliders and lights up the ones it changed; a dot before a name =
it differs from the preset, double-click the name to put it back. "Prompt text it writes" opens and closes with a click.</p>
<p><b>Zones</b> with several props: <b>By prop</b> gives each prop its own colour, <b>By part</b> each prop's part colours.</p>
<p><b>Keys</b>: the arrows move the selected prop on the floor (Shift: further), Ctrl + left / right turns it 15 degrees
(Shift: 45), Ctrl+Z undo, Ctrl+Shift+Z or Ctrl+Y redo, Delete removes the selected prop (with several), Esc closes.</p>`;

let E = null;   // the one open editor

export function closeEditorFor(node) { if (E && E.node === node) finish(false, true); }
export const editorOpenFor = (node) => !!E && E.node === node;

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

export function openEditor(node) {
  if (E) { if (E.node === node) return; finish(false, true); }
  injectEditorCSS();
  const st0 = stateOf(node);
  E = {
    node, st: clone(st0), saved: JSON.stringify(st0), undo: [], redo: [], tab: {}, mine: getMine(),
    sc: null, scKey: "", hold: null, raf: 0, textT: 0,
    reloadMine: () => getMine(),
  };
  const layout = createEditorLayout({
    editorName: "Props", editorId: "pix-props-editor", leftWidth: 300, rightWidth: 420,
    showUndoRedo: true, showZoomBar: true, showStatusBar: false,
    onSave: () => finish(true), onClose: () => askClose(),
    onUndo: () => undoRedo(-1), onRedo: () => undoRedo(1),
    onZoomIn: () => zoomBy(1 / 1.18), onZoomOut: () => zoomBy(1.18), onZoomFit: () => commit({ ...E.st, cam: { ...E.st.cam, zoom: 1, px: 0, py: 0 } }),
    helpContent: HELP, helpTitle: "Props Pixaroma",
  });
  E.layout = layout;
  layout.closeBtn.textContent = "Save picture";
  layout.closeBtn.title = "Save the picture the view shows (at W x H) to your Downloads";
  layout.onSaveToDisk = () => savePicture();

  // ── left: the scene + the library ──
  const left = el("div", "pix-ppe-left");
  const sceneBox = el("div", "pix-ppe-scene");
  sceneBox.appendChild(el("div", "pix-ppe-h", "Scene"));
  E.objsEl = el("div", "pix-ppe-objs");
  const add = el("button", "pix-ppe-add", "+ Add object");
  add.type = "button";
  add.title = "Put a copy of the selected prop beside the others (never inside them), then pick another prop in the library to change it.";
  add.addEventListener("click", () => {
    if (E.st.objects.length >= MAX_OBJECTS) return;
    commit(addObject(E.st, E.mine), { refit: true });
    toast("Added beside the others. Click a prop in the library to change it, or drag it on the floor.");
  });
  E.addBtn = add;
  sceneBox.append(E.objsEl, add);
  const libWrap = el("div", "pix-ppe-libwrap");
  E.browser = createLibraryBrowser({
    narrow: true,
    current: () => selObj(E.st).id,
    clay: () => E.st.clay,
    onPick: (id) => { pushRecent(id); commit(settle(withProp(E.st, id)), { refit: E.st.objects.length === 1 }); },
    onPickPreset: (id, i) => { pushRecent(id); stopGlide(true); E.glideBase = E.st; E.st = withProp(E.st, id); pickPreset(i); },
  });
  libWrap.appendChild(E.browser.el);
  left.append(sceneBox, libWrap);
  layout.leftSidebar.appendChild(left);

  // ── middle: the view, the bar, the presets ──
  const mid = el("div", "pix-ppe-mid");
  const view = el("div", "pix-ppe-view");
  view.tabIndex = -1;
  const canvas = el("canvas");
  const hint = el("div", "pix-ppe-hint", "Drag to turn the view, right-drag to move it, wheel to zoom. Ctrl + drag a prop turns it, the arrow keys move it.");
  view.append(canvas, hint);
  E.view = view; E.canvas = canvas; E.hint = hint;
  const bar = el("div", "pix-ppe-bar");
  const views = el("div", "pix-ppe-grp");
  E.viewBtns = VIEWS.map((v) => {
    const b = el("button", "pix-ppe-btn", v.label); b.type = "button"; b.title = `Camera: ${v.label} view, framed`;
    b.addEventListener("click", () => commit(withView(E.st, v.id)));
    views.appendChild(b); return b;
  });
  const looks = el("div", "pix-ppe-grp");
  E.lookBtns = LOOKS.map((k) => {
    const b = el("button", "pix-ppe-btn", LOOK_LABEL[k]); b.type = "button"; b.title = `Show the ${k} picture in the view (what that output gives at Run)`;
    b.addEventListener("click", () => commit({ ...E.st, look: k }, { quiet: true }));
    looks.appendChild(b); return b;
  });
  // zones with several props: one colour per prop, or each prop's part colours (shown only then, beside the looks)
  const zby = el("div", "pix-ppe-grp pix-ppe-zby");
  zby.setAttribute("role", "group"); zby.setAttribute("aria-label", "Zones colours");
  E.zbyBtns = [["part", "By part", "Zones: each prop's part colours (the same colours on every prop)"],
    ["prop", "By prop", "Zones: one colour per prop (red, blue, yellow ... in the order of the scene)"]].map(([id, label, tip]) => {
    const b = el("button", "pix-ppe-btn", label); b.type = "button"; b.title = tip; b.dataset.z = id;
    b.addEventListener("click", () => commit({ ...E.st, zoneBy: id }));
    zby.appendChild(b); return b;
  });
  E.zbyGrp = zby;
  const size = el("div", "pix-ppe-grp");
  const num = (key, label) => {
    const box = el("label", "pix-ppe-num"), inp = el("input");
    inp.type = "text"; inp.inputMode = "numeric"; inp.setAttribute("aria-label", key === "w" ? "Picture width" : "Picture height");
    box.title = `${key === "w" ? "Width" : "Height"} of the pictures, ${SIZE_MIN} to ${SIZE_MAX}, a step of 8`;
    box.append(el("b", null, label), inp);
    inp.addEventListener("keydown", inp._pixKey = (e) => {
      e.stopPropagation();
      if (e.key === "Enter") inp.blur();
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        commit({ ...E.st, [key]: (parseInt(inp.value, 10) || E.st[key]) + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 64 : 8) });
        inp.value = String(E.st[key]);   // the bar skips a focused field: without this the next arrow counted from the old number
      }
    });
    inp.addEventListener("change", () => { const v = parseInt(inp.value, 10); if (Number.isFinite(v)) commit({ ...E.st, [key]: v }); else syncBar(); });
    size.appendChild(box);
    return inp;
  };
  E.wIn = num("w", "W");
  const swap = el("button", "pix-ppe-btn", "⇄"); swap.type = "button"; swap.title = "Swap width and height"; swap.setAttribute("aria-label", swap.title);
  swap.addEventListener("click", () => commit({ ...E.st, w: E.st.h, h: E.st.w }));
  size.appendChild(swap);
  E.hIn = num("h", "H");
  const extra = el("div", "pix-ppe-grp");
  E.shadowBtn = el("button", "pix-ppe-btn", "Shadow"); E.shadowBtn.type = "button";
  E.shadowBtn.title = "The soft shadow on the ground (off = the props alone; the camera can then look from underneath)";
  E.shadowBtn.addEventListener("click", () => commit({ ...E.st, shadow: !E.st.shadow }));
  E.clayBtn = el("button", "pix-ppe-btn"); E.clayBtn.type = "button";
  E.claySw = el("span", "sw"); E.clayName = el("span");
  E.clayBtn.append(E.claySw, E.clayName);
  E.clayBtn.addEventListener("click", () => openClay(E.clayBtn));
  extra.append(E.shadowBtn, E.clayBtn);
  bar.append(views, looks, zby, size, extra);
  const pre = el("div", "pix-ppe-pre");
  pre.appendChild(el("div", "pix-ppe-h", "Presets"));
  E.strip = el("div", "pix-ppe-strip");
  pre.appendChild(E.strip);
  mid.append(view, bar, pre);
  layout.workspace.appendChild(mid);

  // ── right: the sliders (editor_panel.mjs) ──
  E.rightEl = el("div", "pix-ppe-right");
  layout.rightSidebar.insertBefore(E.rightEl, layout.sidebarFooter);

  E.commit = commit; E.live = live; E.settle = settle; E.toast = toast;
  E.redrawPresets = drawPresets;
  E.updateTexts = updateTexts;

  installView();
  E.keyFn = onKey;
  window.addEventListener("keydown", E.keyFn, true);
  E.undoGuardOff = installGraphUndoGuard(() => !!E && layout.overlay.isConnected);
  layout.onCleanup = () => { /* finish() does the rest */ };
  layout.mount();
  E.ro = new ResizeObserver(() => requestDraw());
  E.ro.observe(view);
  refreshAll();
}

// ── state changes ────────────────────────────────────────────────────────────
function sceneFor(st) {
  const key = JSON.stringify(st.objects);
  if (E.sc && E.scKey === key) return E.sc;
  if (E.sc) disposeTree(E.sc.root);
  E.sc = buildScene(st, E.mine);
  E.scKey = key;
  return E.sc;
}
/** A change while a slider moves: shown, no undo step. */
function live(st) {
  E.st = normalize(st);
  requestDraw();
}
/** A finished change: one undo step, everything shown again. opts.refit: frame the scene again (zoom 1). */
function commit(st, opts = {}) {
  // a run of arrow presses still waiting for its timer becomes its OWN step first (review 11: a commit within 450 ms
  // of an arrow pushed the run's end and then its start, so the second Ctrl+Z went forward again)
  if (E.nudgeFrom) flushNudge();
  E.sliderBase = null;   // a slider drag that ended on its start value fires no change: its base must not outlive it
  const prev = JSON.stringify(E.st);
  let next = normalize(st);
  if (opts.refit) next.cam = { ...next.cam, zoom: 1, px: 0, py: 0 };
  if (JSON.stringify(next) === prev) { refreshAll(); return; }
  E.undo.push(prev);
  if (E.undo.length > 200) E.undo.shift();
  E.redo = [];
  E.st = next;
  refreshAll();
}
function settle(st) {
  const s = clone(st);
  settleObject(s, s.sel, E.mine);
  return s;
}
function undoRedo(dir) {
  stopGlide(true);   // a glide still running ends first, so undo steps back over it as one step
  flushNudge();      // the same for a run of arrow presses
  E.sliderBase = null;
  const from = dir < 0 ? E.undo : E.redo, to = dir < 0 ? E.redo : E.undo;
  if (!from.length) { toast(dir < 0 ? "Nothing to undo." : "Nothing to redo."); return; }
  to.push(JSON.stringify(E.st));
  E.st = normalize(JSON.parse(from.pop()));
  refreshAll();
}
function zoomBy(f) {
  const c = E.st.cam;
  commit({ ...E.st, cam: { ...c, zoom: Math.min(20, Math.max(0.05, c.zoom * f)) } });
}
function pickPreset(i) {
  const o = selObj(E.st), list = presetList(o.id, E.mine);
  if (!list.length) return;
  const k = ((i % list.length) + list.length) % list.length;
  glideTo(E, { ...list[k].v }, list[k].name);
}

function refreshAll() {
  if (!E) return;
  E.layout.setUndoState({ canUndo: E.undo.length > 0, canRedo: E.redo.length > 0 });
  drawObjects();
  drawPresets();
  renderPanel(E);
  syncBar();
  const o = selObj(E.st);
  if (E.libFor !== o.id) { E.libFor = o.id; E.browser.redraw(); }   // the library only marks the selected prop
  E.layout.setZoomLabel(Math.round(100 / E.st.cam.zoom) + "%");
  requestDraw();
}
function syncBar() {
  const st = E.st, vid = viewOf(st);
  E.viewBtns.forEach((b, i) => b.classList.toggle("on", VIEWS[i].id === vid));
  E.lookBtns.forEach((b, i) => b.classList.toggle("on", LOOKS[i] === st.look));
  const zb = zoneByOf(st);
  E.zbyGrp.hidden = !(st.look === "zones" && st.objects.length > 1);
  E.zbyBtns.forEach((b) => { b.classList.toggle("on", b.dataset.z === zb); b.setAttribute("aria-pressed", String(b.dataset.z === zb)); });
  if (document.activeElement !== E.wIn) E.wIn.value = String(st.w);
  if (document.activeElement !== E.hIn) E.hIn.value = String(st.h);
  E.shadowBtn.classList.toggle("on", st.shadow);
  E.shadowBtn.setAttribute("aria-pressed", String(st.shadow));
  const L = LIB.clayLook(st.clay);
  E.claySw.style.background = "#" + new THREE.Color(L.c).getHexString();
  E.clayName.textContent = L.name;
  E.clayBtn.setAttribute("aria-label", `Clay colour: ${L.name}`);
}
function drawObjects() {
  const st = E.st;
  E.objsEl.textContent = "";
  st.objects.forEach((o, i) => {
    const row = el("div", "pix-ppe-obj" + (i === st.sel ? " on" : ""));
    row.appendChild(el("span", "d"));
    row.appendChild(el("span", "t", `${propInfo(o.id)?.name || o.id}${o.preset ? ", " + o.preset : ""}`));
    row.title = "Select this prop (its sliders show on the right)";
    row.addEventListener("click", () => { if (E.st.sel !== i) commit({ ...E.st, sel: i }, { quiet: true }); });
    if (st.objects.length > 1) {
      const x = el("button", "x", "✕"); x.type = "button"; x.title = "Remove this prop from the scene"; x.setAttribute("aria-label", x.title);
      x.addEventListener("click", (e) => { e.stopPropagation(); removeObject(i); });
      row.appendChild(x);
    }
    E.objsEl.appendChild(row);
  });
  E.addBtn.disabled = st.objects.length >= MAX_OBJECTS;
  E.addBtn.title = st.objects.length >= MAX_OBJECTS ? `Up to ${MAX_OBJECTS} props in one scene.` : "Put a copy of the selected prop beside the others (never inside them), then pick another prop in the library to change it.";
}
function removeObject(i) {
  if (E.st.objects.length < 2) return;
  const st = clone(E.st);
  st.objects.splice(i, 1);
  // what stood on it drops to the floor (and settles there); later supports shift down by one
  const fell = [];
  st.objects.forEach((o, k) => { if (o.on === i) { o.on = -1; fell.push(k); } else if (o.on > i) o.on -= 1; });
  for (const k of fell) settleObject(st, k, E.mine);
  st.sel = Math.min(st.sel >= i ? Math.max(0, st.sel - 1) : st.sel, st.objects.length - 1);
  commit(st, { refit: true });
}
function drawPresets() {
  const o = selObj(E.st), list = presetList(o.id, E.mine), cur = presetIndex(E.st, E.mine);
  const key = o.id + "|" + list.map((p) => p.name).join("|") + "|" + E.st.clay;
  if (E.stripKey !== key) {
    E.stripKey = key;
    E.strip.textContent = "";
    list.forEach((p, i) => {
      const b = el("button", "pix-ppe-pcard" + (p.mine ? " mine" : "")); b.type = "button"; b.dataset.i = String(i); b.title = p.name + (p.mine ? " (My preset; right-click to delete it)" : "");
      const th = el("div", "th");
      th.appendChild(lazyThumb(o.id, p.v, E.st.clay));
      b.append(th, el("span", "nm", p.name));
      b.addEventListener("click", () => pickPreset(i));
      if (p.mine) b.addEventListener("contextmenu", async (e) => {
        e.preventDefault();
        if (await pixConfirm({ title: "Delete this preset?", message: `"${p.name}" will be removed from My presets.`, okText: "Delete", danger: true })) {
          deleteMine(o.id, p.name); E.mine = getMine(); E.stripKey = ""; refreshAll();
        }
      });
      E.strip.appendChild(b);
    });
  }
  E.strip.querySelectorAll(".pix-ppe-pcard").forEach((b) => b.classList.toggle("on", +b.dataset.i === cur));
}
function openClay(anchor) {
  if (popupFor(anchor)) { closePopup(); return; }
  const pop = el("div", "mats");
  for (const L of LIB.CLAY_LOOKS) {
    const b = el("button", "mt" + (L.id === E.st.clay ? " on" : "")); b.type = "button";
    const im = el("img"); im.alt = ""; im.src = clayBall(L.id);
    b.append(im, el("span", null, L.name));
    b.addEventListener("click", () => { closePopup(); commit({ ...E.st, clay: L.id }); E.stripKey = ""; drawPresets(); });
    pop.appendChild(b);
  }
  showPopup(pop, anchor, { zoomed: false, minWidth: 120 });
}

// ── the view ─────────────────────────────────────────────────────────────────
function requestDraw() {
  if (!E || E.raf) return;
  E.raf = requestAnimationFrame(() => { if (!E) return; E.raf = 0; drawView(); });
}
function frameRect() {
  const st = E.st, cw = E.view.clientWidth, ch = E.view.clientHeight;
  let fw = cw - 24, fh = fw * st.h / st.w;
  if (fh > ch - 24) { fh = ch - 24; fw = fh * st.w / st.h; }
  fw = Math.max(16, Math.floor(fw)); fh = Math.max(16, Math.floor(fh));
  return { fw, fh, left: Math.round((cw - fw) / 2), top: Math.round((ch - fh) / 2) };
}
function drawView() {
  const st = E.st, r = frameRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.round(r.fw * dpr), H = Math.round(r.fh * dpr), cv = E.canvas;
  if (cv.width !== W) cv.width = W;
  if (cv.height !== H) cv.height = H;
  Object.assign(cv.style, { width: r.fw + "px", height: r.fh + "px", left: r.left + "px", top: r.top + "px" });
  try {
    const sc = sceneFor(st);
    const c = drawInto(cv, sc, st, st.look, E.hold);
    E.cam = c;
    E.minEl = st.shadow && c ? minEl(c.target.y, c.dist ?? c.camera.position.distanceTo(c.target)) : -89;
    if (st.objects.length > 1 && c) outlineSelected(cv, c, sc);
  } catch (e) {
    console.warn("[Pixaroma.Props] the editor view could not be drawn", e);
  }
  clearTimeout(E.textT);
  E.textT = setTimeout(updateTexts, 120);
}
/** The selected prop's footprint, dashed, on the floor (several props only). */
function outlineSelected(cv, c, sc) {
  const o = selObj(E.st), F = footprint(o, E.mine), x = cv.getContext("2d"), v = new THREE.Vector3();
  // at the height it really stands (a podium's top), not on the floor under it
  const y = sc.root.children[E.st.sel]?.position.y ?? (o.y || 0);
  x.save();
  x.lineWidth = Math.max(1.5, cv.width / 600);
  x.setLineDash([6 * cv.width / 900, 4 * cv.width / 900]);
  x.strokeStyle = "rgba(246,103,68,.95)";
  x.beginPath();
  F.forEach(([px, pz], i) => {
    v.set(px, y + 0.002, pz).project(c.camera);
    const sx = (v.x + 1) / 2 * cv.width, sy = (1 - v.y) / 2 * cv.height;
    if (i) x.lineTo(sx, sy); else x.moveTo(sx, sy);
  });
  x.closePath(); x.stroke(); x.restore();
}
function updateTexts() {
  if (!E?.textEls || !E.sc) return;
  try {
    const c = cameraFor(E.sc, E.st.cam, E.st.w / E.st.h, E.st.shadow);
    E.textEls.prop.textContent = propText(E.sc, c);
    E.textEls.cam.textContent = cameraText(E.sc, E.st.cam, c.el);
    E.textEls.zones.textContent = zonesNote(E.sc, E.st, c);
  } catch (_e) { /* the texts wait for the next draw */ }
}

const TAN = Math.tan(17 * Math.PI / 180);
function installView() {
  const view = E.view;
  let drag = null, wheelT = 0;
  const ndcOf = (e) => {
    const r = E.canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)];
  };
  view.addEventListener("contextmenu", (e) => e.preventDefault());
  view.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.button !== 2) return;
    e.preventDefault();
    flushNudge();   // arrow presses before this drag are their own undo step
    view.focus({ preventScroll: true });
    E.hint.classList.add("gone");
    const st = E.st;
    drag = { x: e.clientX, y: e.clientY, cam: { ...st.cam }, h: E.canvas.clientHeight || 300, moved: false, mode: e.button === 2 || e.shiftKey ? "pan" : "orbit" };
    // a press ON a prop: Ctrl + drag turns it (any number of props); with several props a plain drag moves it on the
    // floor. Both hold the camera, so the view does not chase the changing fit.
    const turnKey = e.ctrlKey || e.metaKey;
    if (e.button === 0 && !e.shiftKey && !e.altKey && (turnKey || st.objects.length > 1) && E.cam && E.sc) {
      const i = pickObject(E.sc, E.cam.camera, ndcOf(e));
      // the grab point on the level the prop stands on (the floor, or a podium's top), so the hold keeps the offset
      // A FLYING prop (the bat, its mesh says userData.air) is grabbed and moved on the level of its lowest point: on the
      // floor's level it ran 1.5-4.8x faster than the pointer, and with a low camera the press orbited (11-30, fly_drag.js)
      const hd = i >= 0 ? E.sc.root.children[i] : null, airY = hd ? (hd.children[0]?.userData.air || 0) * hd.scale.y : 0;
      const baseY = hd ? (hd.position.y || 0) : 0;
      const p0 = i >= 0 ? planePoint(E.cam.camera, ndcOf(e), baseY + airY) : null;
      if (i >= 0 && (turnKey || p0)) {
        const hold = cameraFor(E.sc, st.cam, st.w / st.h, st.shadow);
        drag = { ...drag, mode: turnKey ? "turn" : "move", i, p0, airY, o0: { x: st.objects[i].x, z: st.objects[i].z, turn: st.objects[i].turn || 0 }, before: JSON.stringify(st), hold };
        E.hold = hold;
        if (st.sel !== i) E.st = { ...E.st, sel: i };
        view.classList.add(turnKey ? "turning" : "moving");
      }
    }
    try { view.setPointerCapture(e.pointerId); } catch (_e) { /* old browser */ }
    if (drag.mode !== "move") view.classList.add("dragging");
  });
  view.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (!(e.buttons & 3)) { end(); return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
    if (drag.mode === "move") {
      const st = clone(E.st), ndc = ndcOf(e);
      // over the TOP of another prop (not itself, not what stands on it): it goes on top, centred under the pointer;
      // anywhere else it slides on the floor round the others
      const ex = dependents(st, drag.i); ex.add(drag.i);
      let top = E.sc ? topHit(E.sc, drag.hold.camera, ndc, ex) : null;
      // only something SMALLER goes on top (a bottle on a table, never a table on a podium seen through it)
      if (top && footprintArea(st.objects[drag.i], E.mine) > 0.9 * footprintArea(st.objects[top.j], E.mine)) top = null;
      if (top) placeObject(st, drag.i, { x: Math.round(top.point.x * 1e4) / 1e4, z: Math.round(top.point.z * 1e4) / 1e4, on: top.j }, E.mine);
      else {
        const p = planePoint(drag.hold.camera, ndc, drag.airY || 0);
        if (!p) return;
        placeObject(st, drag.i, { x: Math.round((drag.o0.x + p.x - drag.p0.x) * 1e4) / 1e4, z: Math.round((drag.o0.z + p.z - drag.p0.z) * 1e4) / 1e4, on: -1 }, E.mine);
      }
      live(st);
      return;
    }
    if (drag.mode === "turn") {
      // half a degree per pixel to the right = turning it the way the pointer goes (counter-clockwise seen from above
      // is +turn in three.js, and the pointer moving right over the front of a prop swings it that way)
      const st = clone(E.st);
      placeObject(st, drag.i, { turn: ((Math.round(drag.o0.turn + dx * 0.5) % 360) + 360) % 360 }, E.mine);
      live(st);
      return;
    }
    const c = { ...drag.cam };
    if (drag.mode === "pan") {
      const s = 2 * TAN * c.zoom / Math.max(1, drag.h);
      c.px = drag.cam.px - dx * s; c.py = drag.cam.py + dy * s;
    } else {
      c.az = drag.cam.az - dx * 0.4;
      c.el = Math.min(89, Math.max(E.minEl ?? -89, drag.cam.el + dy * 0.3));
    }
    live({ ...E.st, cam: c });
  });
  const end = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    view.classList.remove("dragging", "moving", "turning");
    if (d.mode === "move" || d.mode === "turn") {
      // the view stays where it was: the stored camera is re-expressed against the new fit
      const sc = sceneFor(E.st), st = clone(E.st);
      st.cam = relCam(sc, d.hold, st.w / st.h);
      E.hold = null;
      const now = JSON.stringify(normalize(st));
      E.st = normalize(JSON.parse(d.before));
      if (now !== JSON.stringify(E.st)) commit(JSON.parse(now));
      else refreshAll();
      return;
    }
    if (d.moved) { const cur = E.st; E.st = normalize({ ...cur, cam: d.cam }); commit(cur); }
  };
  view.addEventListener("pointerup", end);
  view.addEventListener("pointercancel", end);
  view.addEventListener("dblclick", (e) => { e.preventDefault(); commit({ ...E.st, cam: { ...E.st.cam, zoom: 1, px: 0, py: 0 } }); });
  view.addEventListener("wheel", (e) => {
    e.preventDefault();
    if (!E.wheelFrom) E.wheelFrom = { ...E.st.cam };
    const c = E.st.cam;
    live({ ...E.st, cam: { ...c, zoom: Math.min(20, Math.max(0.05, c.zoom * Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * 0.0022))) } });
    clearTimeout(wheelT);
    wheelT = setTimeout(() => {
      if (!E) return;
      const cur = E.st, from = E.wheelFrom; E.wheelFrom = null;
      E.st = normalize({ ...cur, cam: from }); commit(cur);
    }, 350);
  }, { passive: false });
}

// ── keys, save, close ────────────────────────────────────────────────────────
// The arrows move the selected prop on the floor as the camera sees it (right = to the right of the picture, up = away);
// Shift = 5 times further; Ctrl + left / right turns it 15 degrees (Shift: 45). A run of presses is ONE undo step, and
// the camera stays where it is (relCam), like a drag.
const NUDGE = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
function nudge(key, big, turn) {
  const [sx, sy] = NUDGE[key];
  if (turn && !sx) return;
  stopGlide(true);   // a preset glide still running ends first (its own undo step)
  const sc0 = sceneFor(E.st), hold = cameraFor(sc0, E.st.cam, E.st.w / E.st.h, E.st.shadow);
  const st = clone(E.st), o = st.objects[st.sel];
  if (turn) placeObject(st, st.sel, { turn: ((Math.round((o.turn || 0) + sx * (big ? 45 : 15)) % 360) + 360) % 360 }, E.mine);
  else {
    const A = st.cam.az * Math.PI / 180, step = 0.02 * (sc0.unit || 1) * (big ? 5 : 1);
    // right on the floor = (cos A, -sin A); away from the camera = (-sin A, -cos A)
    placeObject(st, st.sel, {
      x: Math.round((o.x + (sx * Math.cos(A) - sy * Math.sin(A)) * step) * 1e4) / 1e4,
      z: Math.round((o.z + (-sx * Math.sin(A) - sy * Math.cos(A)) * step) * 1e4) / 1e4,
    }, E.mine);
  }
  st.cam = relCam(sceneFor(st), hold, st.w / st.h);
  if (!E.nudgeFrom) E.nudgeFrom = E.st;
  live(st);
  clearTimeout(E.nudgeT);
  E.nudgeT = setTimeout(flushNudge, 450);
}
/** End a run of arrow presses: one undo step from where it started. */
function flushNudge() {
  if (!E) return;
  clearTimeout(E.nudgeT);
  if (!E.nudgeFrom) return;
  const cur = E.st;
  E.st = normalize(E.nudgeFrom); E.nudgeFrom = null;
  commit(cur);
}
function onKey(e) {
  if (!E) return;
  // a confirm dialog is open: its own key handler (added after this one) answers Esc / Enter. Acting here first
  // opened a SECOND "Close without saving?" on every Esc, and Esc on "Delete this preset?" closed the editor.
  if (document.querySelector(".pix-cfm-back")) return;
  // the framework stops every key at the window while the editor is open, so a field's own handler (Enter in the
  // preset name, arrows in W / H, Enter in the library search) never ran: the field hands it over as _pixKey
  const own = e.target?._pixKey;
  if (typeof own === "function" && E.layout?.overlay?.contains(e.target)) { own(e); return; }
  if (e.key === "Escape" && popupOpen()) { e.preventDefault(); closePopup(); return; }
  const t = e.target, typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
  // a slider / checkbox keeps focus after a drag: only TEXT fields hold back undo / redo / Esc (review 2026-11-27:
  // Ctrl+Z did nothing after dragging a slider); Delete keeps the stricter test, never removing a prop from a control
  const writing = typing && !(t.tagName === "INPUT" && /^(range|checkbox|radio|button|color)$/.test(t.type));
  const mod = e.ctrlKey || e.metaKey;
  if (mod && (e.key === "z" || e.key === "Z") && !writing) { e.preventDefault(); undoRedo(e.shiftKey ? 1 : -1); return; }
  if (mod && (e.key === "y" || e.key === "Y") && !writing) { e.preventDefault(); undoRedo(1); return; }
  if (NUDGE[e.key] && !typing && !e.altKey) { e.preventDefault(); nudge(e.key, e.shiftKey, mod); return; }
  if ((e.key === "Delete" || e.key === "Backspace") && !typing && E.st.objects.length > 1) { e.preventDefault(); removeObject(E.st.sel); return; }
  if (e.key === "Escape" && !writing && !popupOpen()) { e.preventDefault(); askClose(); }
}
async function askClose() {
  if (!E) return;
  if (JSON.stringify(normalize(E.st)) !== E.saved) {
    const ok = await pixConfirm({ title: "Close without saving?", message: "Your changes in the editor will be lost. Save puts them on the node.", okText: "Close without saving", cancelText: "Keep editing", danger: true });
    if (!ok) return;
  }
  finish(false);
}
function finish(save, silent = false) {
  if (!E) return;
  stopGlide(save);   // Save during a glide keeps where it was going; Close drops it (its next frame threw on a null E)
  clearTimeout(E.nudgeT);
  const cur = E;
  if (save) {
    const node = cur.node;
    node.properties = node.properties || {};
    node.properties[PROP_KEY] = normalize(cur.st);
    renderFace(node);
    notifyGraphChanged();
  }
  E = null;
  closePopup();
  try { window.removeEventListener("keydown", cur.keyFn, true); } catch (_e) { /* gone */ }
  try { cur.ro?.disconnect(); } catch (_e) { /* gone */ }
  try { cancelAnimationFrame(cur.raf); } catch (_e) { /* none */ }
  clearTimeout(cur.textT);
  try { cur.undoGuardOff?.(); } catch (_e) { /* released */ }
  if (cur.sc) disposeTree(cur.sc.root);
  try { cur.layout.unmount(); } catch (_e) { /* already gone */ }
  void silent;
}

let _toastT = 0;
/** A short note at the bottom of the view (the hint's place), gone after 3.5 s. */
function toast(msg) {
  if (!E) return;
  E.hint.textContent = msg;
  E.hint.classList.remove("gone");
  clearTimeout(_toastT);
  _toastT = setTimeout(() => { if (E) E.hint.classList.add("gone"); }, 3500);
}

async function savePicture() {
  if (!E) return;
  try {
    const st = E.st, sc = sceneFor(st), pass = { clay: "image", zones: "zones", depth: "depth", normal: "normal", mask: "mask" }[st.look];
    const shot = await capture(sc, st, { [pass]: true });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(shot[pass]);
    a.download = `props_${selObj(st).id}_${st.look}_${st.w}x${st.h}.png`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast("Saved to your Downloads.");
  } catch (e) { toast(`The picture could not be saved: ${e?.message || e}`); }
}
