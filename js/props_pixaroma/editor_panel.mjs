// Props Pixaroma - the editor's right column: the selected prop's sliders in tabs (full names; a choice of 5+ options
// as picture tiles), the preset glide that lights up what it changed, Random / Save as preset / Reset, where the prop
// stands (turn, size), and the prompt text it writes. The mock-up's renderPanel / goTo / layoutChips / fsTiles.
import { LIB, presetList, propValues, thumb, propOf, buildScene, cameraFor, relCam, disposeTree } from "./engine.mjs";
import { selObj } from "./actions.mjs";
import { propInfo } from "./browser.mjs";
import { addMine } from "./mypresets.mjs";
import { passComfyShortcut } from "../shared/text_shortcuts.mjs";
import { isPlural } from "./words.mjs";
import { placeObject, dependents } from "./scene.mjs";

const near = (a, b) => (typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 1e-6 : a === b);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
function fmt(r, v) { return r.int ? String(Math.round(v)) : (Math.abs(v) < 1 ? v.toFixed(3).replace(/0+$/, "").replace(/\.$/, "") : v.toFixed(2)); }
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
// The framework CSS draws every editor slider's orange up to var(--pxf-fill, 50%). Its own fill helper (theme.mjs
// _pxfUpdateFill: a page-wide input listener + a patched value setter) only reaches sliders ALREADY inside the overlay,
// and renderPanel builds each slider detached and sets its value before attaching it, then rebuilds on every change:
// so every slider fell back to 50 % (the user 12-06, UI #48). The BUILD call is the fix (mutation-checked live); the
// input and syncValues calls keep it right without leaning on that global patch. Every other change rebuilds the panel.
function fillOf(rg) {
  const mn = +rg.min, mx = +rg.max, v = +rg.value;
  rg.style.setProperty("--pxf-fill", (mx > mn ? clamp((v - mn) / (mx - mn), 0, 1) * 100 : 0) + "%");
}

// The prompt-text fold, remembered per browser (a viewer convenience: localStorage may be blocked, then it stays folded)
const TEXTS_KEY = "pixaroma.props.textsOpen";
let _textsOpen = null;
function textsOpen(set) {
  if (set !== undefined) {
    _textsOpen = !!set;
    try { localStorage.setItem(TEXTS_KEY, _textsOpen ? "1" : "0"); } catch (_e) { /* blocked: this session only */ }
    return _textsOpen;
  }
  if (_textsOpen === null) {
    try { _textsOpen = localStorage.getItem(TEXTS_KEY) === "1"; } catch (_e) { _textsOpen = false; }
  }
  return _textsOpen;
}

/** The selected object's preset entry ({ name, v, mine? }), or the first. */
export function currentPreset(E) {
  const o = selObj(E.st), list = presetList(o.id, E.mine);
  return list.find((p) => p.name === o.preset) || list[0] || { name: "", v: propOf(o.id).DEF };
}

/** A new state with the selected object's P replaced (and optionally its preset name). */
function withP(E, P, preset) {
  const st = JSON.parse(JSON.stringify(E.st)), o = st.objects[st.sel];
  o.P = { ...P };
  if (preset != null) o.preset = preset;
  return st;
}

// ── the glide (a preset, Random, Reset): numbers move over 480 ms, the rest jump; the changed rows light up ──
// A slider drag updates the view LIVE on every input and commits on release: live() overwrites E.st, so the release's
// commit compared the new value with itself and recorded NO undo step (review 2026-11-27, "Nothing to undo"). The
// state from before the drag's first live update is kept on the editor and put back just before the commit.
function liveFrom(E) { if (!E.sliderBase) E.sliderBase = E.st; }
function liveDone(E) { if (E.sliderBase) { E.st = E.sliderBase; E.sliderBase = null; } }

let _tween = 0, _glideEnd = null;
/** Stop a running glide: apply = jump to its end first (Save, undo), else drop it (Close). */
export function stopGlide(apply) {
  cancelAnimationFrame(_tween); _tween = 0;
  const end = _glideEnd; _glideEnd = null;
  if (apply && end) end();
}
export function glideTo(E, target, presetName = null) {
  // the undo step is taken from the state BEFORE the glide (each frame overwrites E.st): without it Ctrl+Z after Random
  // landed on a half-way frame and the shape before was lost (review 2026-11-27). A glide started mid-glide keeps the
  // first one's base; a preset picked in the library sets the base before it changes the prop.
  if (!E.glideBase) E.glideBase = E.st;
  const o = selObj(E.st), pr = LIB.PROPS[o.id], from = propValues(o, E.mine), DEF = pr.DEF;
  const ints = new Set(Object.values(pr.ROWDEF).filter((r) => r.int || r.type === "choice").map((r) => r.k));
  const changed = Object.keys(DEF).filter((k) => !near(from[k], target[k]));
  const P = { ...from };
  for (const k of Object.keys(DEF)) if (typeof DEF[k] !== "number" || ints.has(k)) P[k] = target[k];
  cancelAnimationFrame(_tween);
  const ms = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 0 : 480, s = performance.now();
  lightTabs(E, changed);
  const end = () => {
    _tween = 0; _glideEnd = null;
    const next = withP(E, { ...target }, presetName);   // from the glide's own state (a library preset pick changed the prop)
    if (E.glideBase) { E.st = E.glideBase; E.glideBase = null; }
    // settled like every other change of a prop (11-29 review 13: a preset / Random / Reset that made it bigger left it
    // standing INSIDE its neighbour; the prop card, the face's pickers and Turn / Size all settle)
    E.commit(E.settle(next), { refit: true });
    renderPanel(E);
    litRows(E, changed);
  };
  _glideEnd = end;
  const step = (now) => {
    let k = ms ? clamp((now - s) / ms, 0, 1) : 1;
    k = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    for (const key of Object.keys(DEF)) if (typeof DEF[key] === "number" && !ints.has(key)) P[key] = from[key] + (target[key] - from[key]) * k;
    if (k < 1) {
      E.live(withP(E, P, presetName));
      syncValues(E);
      _tween = requestAnimationFrame(step);
    } else end();
  };
  _tween = requestAnimationFrame(step);
}
function litRows(E, keys) {
  for (const row of E.rightEl.querySelectorAll(".pix-ppe-row[data-k]")) {
    if (!keys.includes(row.dataset.k)) continue;
    row.classList.add("lit");
    setTimeout(() => row.classList.remove("lit"), 900);
  }
}
function lightTabs(E, keys) {
  const pr = LIB.PROPS[selObj(E.st).id];
  const hit = new Set(keys.map((k) => pr.ROWDEF[k]?.tab).filter(Boolean));
  for (const t of E.rightEl.querySelectorAll(".pix-ppe-tab")) t.classList.toggle("lit", hit.has(t.dataset.t));
  clearTimeout(lightTabs._t);
  lightTabs._t = setTimeout(() => { for (const t of E.rightEl.querySelectorAll(".pix-ppe-tab")) t.classList.remove("lit"); }, 2600);
}
function syncValues(E) {
  const P = propValues(selObj(E.st), E.mine), pr = LIB.PROPS[selObj(E.st).id];
  for (const row of E.rightEl.querySelectorAll(".pix-ppe-row[data-k]")) {
    const r = pr.ROWDEF[row.dataset.k]; if (!r || r.type === "choice") continue;
    const rg = row.querySelector("input[type=range]"), nm = row.querySelector(".num");
    if (rg) { rg.value = P[r.k]; fillOf(rg); }
    if (nm && document.activeElement !== nm) nm.value = fmt(r, P[r.k]);
  }
}

// ── choice buttons: one row when every label fits, else the widest EVEN grid, never one alone on the last row ──
function layoutChips(chips) {
  const n = chips.children.length, row = chips.closest(".pix-ppe-row");
  if (!n || row?.classList.contains("tiles")) return;
  row?.classList.remove("stack");
  chips.style.gridTemplateColumns = `repeat(${n}, max-content)`;
  const need = Math.max(...[...chips.children].map((c) => c.getBoundingClientRect().width));
  const cand = [n, ...[6, 5, 4, 3, 2].filter((c) => c < n && n % c === 0), ...[6, 5, 4, 3, 2].filter((c) => c < n && n % c >= 2)];
  const pick = () => { const avail = chips.getBoundingClientRect().width; return cand.find((c) => (avail - 3 * (c - 1)) / c >= need); };
  let cols = pick();
  if (!cols && row) { row.classList.add("stack"); cols = pick(); }
  chips.style.gridTemplateColumns = `repeat(${cols || Math.min(...cand)}, minmax(0, 1fr))`;
}

// ── picture tiles for a choice of 5+ options: the prop with that option, drawn lazily ──
const _tileQ = [];
let _tileRun = false;
function queueTile(im) {
  _tileQ.push(im);
  if (_tileRun) return;
  _tileRun = true;
  const step = () => {
    let im2 = _tileQ.shift();
    while (im2 && !im2.isConnected) im2 = _tileQ.shift();
    if (!im2) { _tileRun = false; return; }
    try { const url = thumb(im2.dataset.id, JSON.parse(im2.dataset.p), 112, 112, im2.dataset.clay); if (url) im2.src = url; } catch (_e) { /* blank tile */ }
    setTimeout(step, 0);
  };
  setTimeout(step, 30);
}

/** The whole right column. */
export function renderPanel(E) {
  const host = E.rightEl;
  const keepScroll = host.scrollTop;
  host.textContent = "";
  const st = E.st, o = selObj(st), pr = propOf(o.id), info = propInfo(o.id);
  const P = propValues(o, E.mine), pv = currentPreset(E).v;

  const cap = el("div", "pix-ppe-cap");
  cap.append(el("b", null, LIB.PROPS[o.id] ? `Adjust the ${(info?.name || pr.noun).toLowerCase()}` : `"${o.id}" is from a newer Pixaroma: update it to see this prop (drawn as a bottle)`),
    el("span", null, "double-click a name = the preset's value"));
  host.appendChild(cap);

  // tabs (none when the prop has one: a lone tab read as a button, the user 11-26)
  const tabId = E.tab[o.id] && pr.TABS.some((t) => t.id === E.tab[o.id]) ? E.tab[o.id] : pr.TABS[0].id;
  if (pr.TABS.length > 1) {
    const tabs = el("div", "pix-ppe-tabs");
    tabs.setAttribute("role", "tablist");
    for (const t of pr.TABS) {
      const b = el("button", "pix-ppe-tab" + (t.id === tabId ? " on" : ""), t.name);
      b.type = "button"; b.dataset.t = t.id; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(t.id === tabId));
      if (t.rows.some((r) => !near(P[r.k], pv[r.k]))) b.classList.add("dirty");
      b.appendChild(el("span", "n"));
      b.addEventListener("click", () => { E.tab[o.id] = t.id; renderPanel(E); });
      tabs.appendChild(b);
    }
    host.appendChild(tabs);
  }

  const rows = el("div", "pix-ppe-rows");
  const tab = pr.TABS.find((t) => t.id === tabId);
  const setK = (k, v, commit) => {
    const P2 = { ...propValues(selObj(E.st), E.mine), [k]: v };
    // a slider RELEASE settles (a table widened to 2.4 m stood with a bottle inside it, settle_probe.js); live frames do not
    if (commit) { liveDone(E); E.commit(E.settle(withP(E, P2))); renderPanel(E); } else { liveFrom(E); E.live(withP(E, P2)); }
  };
  for (const r of tab.rows) {
    const changed = !near(P[r.k], pv[r.k]);
    const off = !!pr.off?.(r.k, P);
    const row = el("div", "pix-ppe-row" + (changed ? " changed" : "") + (off ? " off" : ""));
    row.dataset.k = r.k;
    const lab = el("span", "l", r.l);
    lab.title = `${r.l}${changed ? " (differs from the preset: double-click to put it back)" : ""}`;
    lab.addEventListener("dblclick", () => setK(r.k, pv[r.k], true));
    if (r.type === "choice") {
      row.classList.add("choice");
      const chips = el("div", "pix-ppe-chips");
      chips.setAttribute("role", "group"); chips.setAttribute("aria-label", r.l);
      const tiles = r.opts.length >= 5;
      if (tiles) {
        row.classList.add("tiles");
        const n = r.opts.length, cols = [4, 3, 5, 2].find((c) => n % c === 0 || n % c >= 2) || 4;
        chips.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
      }
      for (const [val, labTxt] of r.opts) {
        const c = el("button", "pix-ppe-chip" + (P[r.k] === val ? " on" : ""));
        c.type = "button"; c.title = labTxt; c.disabled = off;
        if (tiles) {
          const im = el("img"); im.alt = "";
          im.dataset.id = o.id; im.dataset.p = JSON.stringify({ ...P, [r.k]: val }); im.dataset.clay = st.clay;
          c.append(im, el("span", null, labTxt));
          queueTile(im);
        } else c.textContent = labTxt;
        c.addEventListener("click", () => setK(r.k, val, true));
        chips.appendChild(c);
      }
      row.append(lab, chips);
    } else {
      const rg = el("input"); rg.type = "range"; rg.min = r.min; rg.max = r.max; rg.step = r.st; rg.value = P[r.k];
      rg.setAttribute("aria-label", r.l); fillOf(rg);
      const nm = el("input", "num"); nm.type = "text"; nm.inputMode = "decimal"; nm.value = fmt(r, P[r.k]);
      nm.setAttribute("aria-label", `${r.l} value`);
      rg.addEventListener("input", () => { fillOf(rg); const v = r.int ? Math.round(+rg.value) : +rg.value; nm.value = fmt(r, v); setK(r.k, v, false); });
      rg.addEventListener("change", () => { const v = r.int ? Math.round(+rg.value) : +rg.value; setK(r.k, v, true); });
      nm.addEventListener("keydown", nm._pixKey = (e) => { e.stopPropagation(); if (e.key === "Enter") nm.blur(); });
      nm.addEventListener("change", () => { const v = clamp(parseFloat(nm.value) || 0, r.min, r.max); setK(r.k, r.int ? Math.round(v) : v, true); });
      row.append(lab, rg, nm);
    }
    rows.appendChild(row);
    const nt = pr.note?.(r.k, P);
    if (nt) rows.appendChild(el("div", "pix-ppe-note", nt));
  }
  host.appendChild(rows);
  requestAnimationFrame(() => rows.querySelectorAll(".pix-ppe-chips").forEach(layoutChips));

  // Random / Save as preset / Reset
  const acts = el("div", "pix-ppe-acts");
  const bRand = el("button", "pix-ppe-btn", "Random"); bRand.type = "button";
  bRand.title = `Try a new ${pr.noun}: every slider of this prop gets a random value in a sensible range.`;
  bRand.addEventListener("click", () => glideTo(E, pr.random(propValues(selObj(E.st), E.mine), Object.values(pr.ROWDEF))));
  const bSave = el("button", "pix-ppe-btn", "Save as preset"); bSave.type = "button";
  bSave.title = "Keep this shape under My presets (in your ComfyUI settings, for every workflow).";
  const bReset = el("button", "pix-ppe-btn", "↺ Reset"); bReset.type = "button";
  bReset.title = "Back to the preset's values.";
  bReset.disabled = !Object.keys(pr.DEF).some((k) => !near(P[k], pv[k]));
  bReset.addEventListener("click", () => glideTo(E, { ...currentPreset(E).v }));
  acts.append(bRand, bSave, bReset);
  host.appendChild(acts);
  bSave.addEventListener("click", () => {
    const bar = el("div", "pix-ppe-save");
    const inp = el("input"); inp.type = "text"; inp.maxLength = 40; inp.placeholder = "Name your preset"; inp.setAttribute("aria-label", "Preset name");
    const ok = el("button", "pix-ppe-btn pri", "Save"); ok.type = "button";
    const no = el("button", "pix-ppe-btn", "Cancel"); no.type = "button";
    const go = () => {
      const name = addMine(o.id, inp.value, propValues(selObj(E.st), E.mine));
      E.mine = E.reloadMine();
      E.commit(withP(E, propValues(selObj(E.st), E.mine), name));
      E.toast(`Saved "${name}" under My presets.`);
      E.redrawPresets(); renderPanel(E);
    };
    ok.addEventListener("click", go);
    no.addEventListener("click", () => renderPanel(E));
    inp.addEventListener("keydown", inp._pixKey = (e) => {
      if (passComfyShortcut(e, inp)) return;
      e.stopPropagation();
      if (e.key === "Enter") go();
      if (e.key === "Escape") renderPanel(E);
    });
    bar.append(inp, ok, no);
    acts.replaceWith(bar);
    setTimeout(() => inp.focus(), 0);
  });

  // where it stands (turn, tilt, size); the position is set by dragging it on the floor
  const xf = el("div", "pix-ppe-xf");
  xf.appendChild(el("div", "pix-ppe-h", st.objects.length > 1 ? `Place ${isPlural(pr.noun) ? "these" : "this"} ${pr.noun} (${st.sel + 1} of ${st.objects.length})` : `Place the ${pr.noun}`));
  // turn and the two tilts hold the camera while they move (below); double-click a name = 0 for them, 1 for Size
  const HOLD = new Set(["turn", "tiltF", "tiltS"]);
  const place = (k, label, min, max, step, val, tip = "", f = (v) => v) => {
    const row = el("div", "pix-ppe-row"), lab = el("span", "l", label);
    if (tip) lab.title = tip;
    const rg = el("input"); rg.type = "range"; rg.min = min; rg.max = max; rg.step = step; rg.value = val; rg.setAttribute("aria-label", label); fillOf(rg);
    const nm = el("input", "num"); nm.type = "text"; nm.value = String(Math.round(val * 100) / 100); nm.setAttribute("aria-label", `${label} value`);
    const put = (v, commit) => {
      // placeObject: what stands on this prop turns / spreads with it, then it is settled
      const s2 = JSON.parse(JSON.stringify(E.st));
      placeObject(s2, s2.sel, { [k]: f(v) }, E.mine);
      // TURN HOLDS THE CAMERA, like Ctrl+drag on the view (12-06, the user: the candelabra moved left and right while it
      // turned): the fit re-centres on the turned prop's outline, so near arms slid the whole prop sideways (499-523 px of
      // 1024). The view draws with E.hold while the slider moves; a finished turn re-expresses the camera (relCam).
      // The TILTS do the same (12-06): the prop tips over in front of a still camera, as on a real table
      if (HOLD.has(k)) {
        const base = E.sliderBase || E.st;
        if (!E.hold) { const sc0 = buildScene(base, E.mine); E.hold = cameraFor(sc0, base.cam, base.w / base.h, base.shadow); disposeTree(sc0.root); }
        if (commit) { const sc1 = buildScene(s2, E.mine); s2.cam = relCam(sc1, E.hold, s2.w / s2.h); disposeTree(sc1.root); E.hold = null; }
      }
      if (commit) { liveDone(E); E.commit(s2); } else { liveFrom(E); E.live(s2); }
    };
    // a drag that ends on its start value fires no change: the held camera must not outlive it (it would freeze the view)
    if (HOLD.has(k)) rg.addEventListener("pointerup", () => { E.hold = null; });
    rg.addEventListener("input", () => { fillOf(rg); nm.value = String(Math.round(+rg.value * 100) / 100); put(+rg.value, false); });
    rg.addEventListener("change", () => put(+rg.value, true));
    nm.addEventListener("keydown", nm._pixKey = (e) => { e.stopPropagation(); if (e.key === "Enter") nm.blur(); });
    nm.addEventListener("change", () => put(clamp(parseFloat(nm.value) || 0, min, max), true));
    lab.addEventListener("dblclick", () => put(HOLD.has(k) ? 0 : 1, true));
    row.append(lab, rg, nm);
    xf.appendChild(row);
  };
  place("turn", "Turn (degrees)", 0, 360, 1, o.turn);
  // (12-06, the user: "Turn only has this one rotation") tip it over: round its own centre, then it rests on what it
  // stands on (engine.mjs mount); 90 = lying down
  place("tiltF", "Tilt forward / back", -90, 90, 1, o.tiltF || 0, "Tip it toward its front (+) or its back (-), in degrees; 90 lays it down. Double-click = upright.");
  place("tiltS", "Tilt sideways", -90, 90, 1, o.tiltS || 0, "Tip it over to one side, in degrees; 90 lays it on its side. Double-click = upright.");
  // SIZE ONLY NEXT TO OTHER PROPS (12-06, the user: "I tried moving the Size slider but it does nothing"): alone, the
  // camera re-frames the prop on every change (zoom is relative to the fit), so the picture does not change; the wheel
  // and + / - frame a lone prop. Every control must visibly change the picture in the state it is shown in. A lone prop
  // that already HAS a Size other than 1 (an old workflow, or the others deleted) keeps the row so it can be reset (a
  // tiny gem's depth range differs there); the saved value is never changed on load.
  const sized = Math.abs((+o.scale || 1) - 1) > 1e-6;
  if (st.objects.length > 1 || sized) place("scale", "Size", 0.25, 4, 0.01, o.scale, "How big it is next to the other props. Double-click = 1.");
  // what it stands on: the floor, or the top of another prop (not one that stands on it)
  if (st.objects.length > 1) {
    const deps = dependents(st, st.sel), cur = st.objects[st.sel].on ?? -1;
    const names = st.objects.map((x) => propInfo(x.id)?.name || LIB.PROPS[x.id]?.noun || x.id);
    const label = (j) => (names.filter((n) => n === names[j]).length > 1 ? `${names[j]} ${names.slice(0, j + 1).filter((n) => n === names[j]).length}` : names[j]);
    const row = el("div", "pix-ppe-row choice"), lab = el("span", "l", "Stands on");
    lab.title = "Put it on the top of another prop, or back on the floor (you can also drag it onto another prop's top)";
    const chips = el("div", "pix-ppe-chips"); chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "Stands on");
    const opts = [[-1, "Floor"], ...st.objects.map((_, j) => [j, label(j)]).filter(([j]) => j !== st.sel && !deps.has(j))];
    for (const [j, txt] of opts) {
      const c = el("button", "pix-ppe-chip" + (cur === j ? " on" : ""), txt); c.type = "button"; c.title = j < 0 ? "Stand it on the floor" : `Stand it on the ${txt.toLowerCase()}`;
      c.addEventListener("click", () => {
        if (cur === j) return;
        const s2 = JSON.parse(JSON.stringify(E.st)), sup = s2.objects[j];
        // onto a prop: to the middle of its top; back to the floor: where it is (then pushed clear)
        placeObject(s2, s2.sel, j < 0 ? { on: -1 } : { on: j, x: sup.x, z: sup.z }, E.mine);
        E.commit(s2);
        if (j >= 0 && (s2.objects[s2.sel].on ?? -1) < 0) E.toast("It did not fit on that top, so it stays on the floor.");
      });
      chips.appendChild(c);
    }
    row.append(lab, chips);
    xf.appendChild(row);
    requestAnimationFrame(() => layoutChips(chips));
  }
  host.appendChild(xf);

  // the prompt text it writes: FOLDED by default (the user 11-28: "the text for prompt takes a lot of space"); a click
  // on the header opens it, and the choice is remembered in this browser
  const open = textsOpen();
  const tx = el("div", "pix-ppe-texts" + (open ? " open" : ""));
  const fold = el("button", "pix-ppe-fold");
  fold.type = "button";
  fold.setAttribute("aria-expanded", String(open));
  fold.title = open ? "Hide the prompt texts" : "Show the prompt texts the node writes (prop_text, camera_text, the zones colours)";
  fold.append(el("span", "chev", "▸"), el("span", "t", "Prompt text it writes"), el("span", "s", open ? "Hide" : "Show"));
  fold.addEventListener("click", () => { textsOpen(!textsOpen()); renderPanel(E); });
  const body = el("div", "pix-ppe-tbody");
  const t1 = el("div", "pix-ppe-ro"), t2 = el("div", "pix-ppe-ro"), t3 = el("div", "pix-ppe-ro");
  t1.append(el("span", "k", "prop_text"), el("span", "v", ""));
  t2.append(el("span", "k", "camera_text"), el("span", "v", ""));
  t3.append(el("span", "k", "zones"), el("span", "v", ""));
  body.append(t1, t2, t3);
  tx.append(fold, body);
  host.appendChild(tx);
  E.textEls = { prop: t1.querySelector(".v"), cam: t2.querySelector(".v"), zones: t3.querySelector(".v") };
  E.updateTexts();
  host.scrollTop = keepScroll;
}
