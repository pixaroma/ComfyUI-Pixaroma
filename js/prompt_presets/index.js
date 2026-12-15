// Prompt Presets Pixaroma: ready-made prompts you PICK (art styles, photo looks, edit prompts), with a
// picture each, a gallery and your own presets. Design: output/claude_output/prompt_presets_2026-12/DESIGN.md.
// Patterns: .claude/patterns/prompt-presets.md.
import { app } from "../../../scripts/app.js";
import {
  applyAdaptiveCanvasOnly, installCanvasZoomPassthrough, installNodeAccent, registerNodeAccent,
  registerNodeHelp, notifyGraphChanged, isVueNodes,
} from "../shared/index.mjs";
import { isGraphLoading } from "../shared/graph_loading.mjs";
import { capComputeSizeInNodes2, growToCoreMinHeight } from "../shared/core_min_size.mjs";
import { followSpellcheck } from "../shared/spellcheck.mjs";
import { passComfyShortcut } from "../shared/text_shortcuts.mjs";
import {
  loadLibrary, onLibraryChange, categories, presetsOf, findPreset, catLabel, pictureUrl, worksOn, weakOn,
  toggleFavorite, pushRecent, templateFor, toast, FAV, RECENT, favorites, recent, MAX_RUN, lib,
} from "./store.mjs";
import {
  readState, writeState, makeSnap, currentSnap, isOutdated, effectiveMode, boxesFor, previewText,
  allRunList, runItems,
} from "./state.mjs";
import { injectCSS, buildFace, flash, WIDGET_MIN_H } from "./face.mjs";
import { openPopup, closePopup } from "./popup.mjs";
import { openGallery } from "./gallery.mjs";
import { PROMPT_PRESETS_HELP } from "./help.mjs";

const CLASS = "PixaromaPromptPresets";
const MIN_W = 360;
const DEFAULT_W = 400;

registerNodeHelp(CLASS, PROMPT_PRESETS_HELP);
registerNodeAccent(CLASS, { title: "Prompt Presets" });

const isWired = (node) => !!node?.inputs?.find((i) => i?.name === "subject" && i.link != null);
const WIRED_LABEL = "(subject from the wire)";

function commit(node, st, { notify = true } = {}) {
  writeState(node, st);
  render(node);
  if (notify) notifyGraphChanged();
}

export function selectPreset(node, p, { keepCat = false, noRecent = false } = {}) {
  if (!p) return;
  const st = readState(node);
  st.id = p.id;
  const inList = presetsOf(st.cat).some((x) => x.id === p.id);
  if (!keepCat || !inList) st.cat = inList && (st.cat === FAV || st.cat === RECENT) ? st.cat : p.cat;
  st.snap = makeSnap(p);
  if (!noRecent) pushRecent(p.id);
  commit(node, st);
}

function step(node, dir) {
  const st = readState(node);
  const list = presetsOf(st.cat);
  if (!list.length) return;
  let i = list.findIndex((p) => p.id === st.id);
  i = i < 0 ? 0 : (i + dir + list.length) % list.length;
  // Inside Recent a pick must not re-order the list it walks, or the arrows only flip between two
  selectPreset(node, list[i], { keepCat: true, noRecent: st.cat === RECENT });
}

function randomPick(st, avoidId) {
  const list = allRunList(st);
  if (!list.length) return null;
  const pool = list.length > 1 ? list.filter((p) => p.id !== avoidId) : list;
  return pool[Math.floor(Math.random() * pool.length)];
}

// ---- render -------------------------------------------------------------------------------
function render(node) {
  const P = node._pixPP;
  if (!P) return;
  const st = readState(node);
  const snap = currentSnap(st);
  const live = findPreset(st.id);
  const wired = isWired(node);

  P.cat.querySelector(".pix-presets-combo-l").textContent = catLabel(st.cat) || snap?.catName || "Pick a category";
  P.preset.querySelector(".pix-presets-combo-l").textContent = snap?.name || (lib() ? "Pick a preset" : "Loading...");
  P.preset.querySelector(".pix-presets-dot").className = "pix-presets-dot is-" + (live?.src === "mine" ? "mine" : live?.src === "edited" ? "edited" : "ours");
  P.preset.title = snap ? `${snap.name} (${snap.catName})\nClick to pick another; type to search every category` : "Preset";

  const em = effectiveMode(snap, st.mode);
  P.bT2i.disabled = !snap?.tpl?.t2i;
  P.bEdit.disabled = !snap?.tpl?.edit;
  P.bT2i.classList.toggle("is-sel", em === "t2i" && !!snap?.tpl?.t2i);
  P.bEdit.classList.toggle("is-sel", em === "edit" && !!snap?.tpl?.edit);

  const url = pictureUrl(live);
  const picKey = url || (live ? "none" : "");
  if (P.picUrl !== picKey) {
    P.picUrl = picKey;
    P.pic.textContent = "";
    if (url) {
      const img = document.createElement("img");
      img.alt = "";
      img.decoding = "async";
      img.src = url;
      img.onerror = () => { if (P.picUrl === url) { P.pic.textContent = "No picture yet"; } };
      P.pic.append(img);
    } else {
      P.pic.textContent = live ? "No picture yet" : "";
    }
  }

  renderFields(node, st, snap, em, wired);

  const w = worksOn(live, em);
  const weak = w ? "" : weakOn(live, em);
  P.works.textContent = w ? "Works on: " + w : weak ? "Weak on: " + weak : (live ? "Not tested yet" : "");
  P.works.classList.toggle("is-ok", !!w);

  P.fav.textContent = live?.fav ? "★" : "☆";
  P.fav.classList.toggle("is-on", !!live?.fav);
  P.fav.title = live?.fav ? "Remove from Favorites" : "Add to Favorites";
  P.fav.disabled = !live;

  const nAll = lib() ? allRunList(st).length : 0;
  P.rAll.textContent = nAll ? `All ${Math.min(nAll, MAX_RUN)}` : "All";
  P.rOne.classList.toggle("is-sel", st.run === "one");
  P.rRnd.classList.toggle("is-sel", st.run === "random");
  P.rAll.classList.toggle("is-sel", st.run === "all");

  P.upd.hidden = !(st.run === "one" && isOutdated(st));

  let text = previewText(st, wired ? WIRED_LABEL : "");
  P.pv.classList.remove("is-warn");
  if (st.run === "all") {
    text = `Runs all ${Math.min(nAll, MAX_RUN)} presets of ${catLabel(st.cat)}, one picture each.`
      + (nAll > MAX_RUN ? ` (Only the first ${MAX_RUN}.)` : "") + "\n\nFirst one:\n" + (text || "");
  } else if (st.run === "random") {
    text = "Each Run picks a random preset of " + catLabel(st.cat) + ". Last pick:\n" + (text || "");
  }
  if (!snap) { text = lib() ? "Pick a preset." : "Loading the presets..."; P.pv.classList.add("is-warn"); }
  if (P.pv.textContent !== text) P.pv.textContent = text;
}

function renderFields(node, st, snap, mode, wired) {
  const P = node._pixPP;
  const tpl = snap?.tpl?.[mode] || "";
  const boxes = boxesFor(tpl, snap?.fdefs);
  const sig = boxes.map((b) => b.key + ":" + b.label).join("|") + "|" + wired;
  if (P.fieldSig !== sig) {
    P.fieldSig = sig;
    P.fields.textContent = "";
    P.inputs = new Map();
    for (const b of boxes) {
      const row = document.createElement("div");
      row.className = "pix-presets-field";
      const lab = document.createElement("label");
      lab.className = "pix-presets-flabel";
      lab.textContent = b.label;
      lab.title = b.label;
      const inp = document.createElement("input");
      inp.type = "text";
      inp.className = "pix-presets-finput";
      inp.setAttribute("aria-label", b.label);
      followSpellcheck(inp);
      const rst = document.createElement("button");
      rst.className = "pix-presets-freset";
      rst.textContent = "↺";
      rst.title = "Back to the example text";
      rst.setAttribute("aria-label", "Back to the example text for " + b.label);
      row.append(lab, inp, rst);
      P.fields.append(row);
      P.inputs.set(b.key, { inp, rst, def: b.def });
      inp.addEventListener("input", () => {
        const s = readState(node);
        s.fields[b.key] = inp.value;
        writeState(node, s);
        rst.hidden = inp.value === P.inputs.get(b.key)?.def;
        const t = previewText(s, isWired(node) ? WIRED_LABEL : "");
        if (s.run === "one") P.pv.textContent = t;
      });
      inp.addEventListener("change", () => { notifyGraphChanged(); render(node); });
      inp.addEventListener("keydown", (e) => {
        if (passComfyShortcut(e, inp, { blur: true })) return;
        e.stopPropagation();
        if (e.key === "Enter") inp.blur();
      });
      rst.addEventListener("click", () => {
        const s = readState(node);
        delete s.fields[b.key];
        commit(node, s);
      });
      if (b.key === "subject" && wired) {
        inp.disabled = true;
        lab.title = "The subject comes from the wire";
      }
    }
  }
  for (const b of boxes) {
    const ref = P.inputs.get(b.key);
    if (!ref) continue;
    ref.def = b.def;
    const val = b.key === "subject" && wired ? WIRED_LABEL
      : (typeof st.fields[b.key] === "string" ? st.fields[b.key] : b.def);
    if (document.activeElement !== ref.inp && ref.inp.value !== val) ref.inp.value = val;
    ref.inp.placeholder = b.def || b.label;
    ref.rst.hidden = (b.key === "subject" && wired) || typeof st.fields[b.key] !== "string" || st.fields[b.key] === b.def;
  }
}

// ---- dropdowns ------------------------------------------------------------------------------
function openCategoryMenu(node) {
  const st = readState(node);
  openPopup(node._pixPP.cat, {
    current: st.cat,
    items: () => {
      const out = [];
      const nf = favorites().length;
      const nr = recent().length;
      out.push({ id: FAV, label: "★ Favorites", sub: String(nf), disabled: !nf });
      out.push({ id: RECENT, label: "Recent", sub: String(nr), disabled: !nr });
      let group = null;
      for (const c of categories()) {
        if (c.group !== group) { group = c.group; out.push({ header: true, label: group }); }
        out.push({ id: c.id, label: c.name, sub: String(presetsOf(c.id).length), dot: c.src === "mine" ? "mine" : null });
      }
      return out;
    },
    onPick: (it) => {
      const s = readState(node);
      s.cat = it.id;
      const list = presetsOf(it.id);
      if (list.length && !list.some((p) => p.id === s.id)) {
        s.id = list[0].id;
        s.snap = makeSnap(list[0]);
      }
      commit(node, s);
    },
  });
}

function openPresetMenu(node) {
  const st = readState(node);
  openPopup(node._pixPP.preset, {
    current: st.id,
    filter: true,
    placeholder: "Search every category",
    items: (q) => {
      const dot = (p) => (p.src === "mine" ? "mine" : p.src === "edited" ? "edited" : "ours");
      if (!q) return presetsOf(st.cat).map((p) => ({ id: p.id, label: (p.fav ? "★ " : "") + p.name, sub: p.sub || "", dot: dot(p), p }));
      const words = q.toLowerCase().split(/\s+/).filter(Boolean);
      const hits = [];
      for (const c of categories()) {
        for (const p of presetsOf(c.id)) {
          const hay = (p.name + " " + p.style + " " + (p.sub || "") + " " + c.name).toLowerCase();
          if (words.every((w) => hay.includes(w))) hits.push({ id: p.id, label: p.name, sub: c.name, dot: dot(p), p });
        }
      }
      return hits.slice(0, 200);
    },
    onPick: (it) => selectPreset(node, it.p, { keepCat: true }),
  });
}

// ---- big view (improvement 7) ---------------------------------------------------------------
function openBig(node) {
  const st = readState(node);
  const snap = currentSnap(st);
  if (!snap) return;
  const url = pictureUrl(findPreset(st.id));
  const ov = document.createElement("div");
  ov.className = "pix-presets-big";
  const box = document.createElement("div");
  box.className = "pix-presets-big-in";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", snap.name);
  if (url) {
    const img = document.createElement("img");
    img.className = "pix-presets-big-pic";
    img.alt = snap.name;
    img.src = url;
    box.append(img);
  }
  const t = document.createElement("div"); t.className = "pix-presets-big-t"; t.textContent = snap.name;
  const c = document.createElement("div"); c.className = "pix-presets-big-c"; c.textContent = snap.catName;
  const x = document.createElement("div"); x.className = "pix-presets-big-x";
  x.textContent = previewText(st, isWired(node) ? WIRED_LABEL : "");
  const b = document.createElement("div"); b.className = "pix-presets-big-b";
  const bc = document.createElement("button"); bc.textContent = "Copy";
  const bx = document.createElement("button"); bx.textContent = "Close"; bx.className = "is-primary";
  b.append(bc, bx);
  box.append(t, c, x, b);
  ov.append(box);
  const close = () => { ov.remove(); window.removeEventListener("keydown", onKey, true); };
  const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  ov.addEventListener("pointerdown", (e) => { if (e.target === ov) close(); });
  bx.addEventListener("click", close);
  bc.addEventListener("click", () => copyText(x.textContent, bc));
  window.addEventListener("keydown", onKey, true);
  document.body.append(ov);
  bx.focus();
}

async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    flash(btn, "Copied");
  } catch (_e) {
    toast("The browser did not allow copying. Select the text and press Ctrl+C.", "warn");
  }
}

// ---- events ---------------------------------------------------------------------------------
function wire(node) {
  const P = node._pixPP;
  const key = (el, fn) => el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } });
  P.cat.addEventListener("click", () => openCategoryMenu(node));
  key(P.cat, () => openCategoryMenu(node));
  P.preset.addEventListener("click", () => openPresetMenu(node));
  key(P.preset, () => openPresetMenu(node));
  P.prev.addEventListener("click", () => step(node, -1));
  P.next.addEventListener("click", () => step(node, 1));
  P.dice.addEventListener("click", () => {
    const st = readState(node);
    const p = randomPick(st, st.id);
    if (p) selectPreset(node, p, { keepCat: true });
  });
  P.pic.addEventListener("click", () => openBig(node));
  const setMode = (m) => { const s = readState(node); if (s.mode !== m) { s.mode = m; commit(node, s); } };
  P.bT2i.addEventListener("click", () => setMode("t2i"));
  P.bEdit.addEventListener("click", () => setMode("edit"));
  const setRun = (r) => { const s = readState(node); if (s.run !== r) { s.run = r; commit(node, s); } };
  P.rOne.addEventListener("click", () => setRun("one"));
  P.rRnd.addEventListener("click", () => setRun("random"));
  P.rAll.addEventListener("click", () => setRun("all"));
  P.fav.addEventListener("click", () => { const s = readState(node); if (findPreset(s.id)) toggleFavorite(s.id); });
  P.copy.addEventListener("click", () => copyText(previewText(readState(node), isWired(node) ? WIRED_LABEL : ""), P.copy));
  P.browse.addEventListener("click", () => openGallery(node, { select: (p) => selectPreset(node, p, { keepCat: false }) }));
  P.updUse.addEventListener("click", () => {
    const s = readState(node);
    const p = findPreset(s.id);
    if (p) { s.snap = makeSnap(p); commit(node, s); }
  });
}

// Re-render every node that is in the workflow (root + subgraphs) when the library changes. A walk, not a
// module-level set: a set would keep every Ctrl+C copy (a clone that never gets onRemoved) alive (VC#8).
onLibraryChange(() => {
  for (const n of nodeIndex().values()) if (n._pixPP) render(n);
});

app.registerExtension({
  name: "Pixaroma.PromptPresets",
  beforeRegisterNodeDef(nodeType, nodeData) {
    if (nodeData.name !== CLASS) return;
    capComputeSizeInNodes2(nodeType);

    const origCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function () {
      const r = origCreated?.apply(this, arguments);
      const node = this;
      if (node.size[0] < DEFAULT_W) node.size[0] = DEFAULT_W;
      const bornInLoad = isGraphLoading();
      queueMicrotask(() => {
        injectCSS();
        const P = buildFace();
        node._pixPP = P;
        installCanvasZoomPassthrough(P.root);
        installNodeAccent(node, P.root);
        const widget = node.addDOMWidget("presets", "pixaroma_prompt_presets", P.root, {
          serialize: false,
          getMinHeight: () => WIDGET_MIN_H,   // a CONSTANT (VC#18): never the live content
        });
        applyAdaptiveCanvasOnly(widget);
        wire(node);
        // A fresh drop (never on the load path): core's own height so the first Ctrl+Z cannot grow it (VC#28).
        if (!bornInLoad && !isGraphLoading() && !isVueNodes()) growToCoreMinHeight(node);
        render(node);
        // Nothing is written here, ever (VC#18): an untouched node runs the live default preset, and its
        // own copy (snap) is taken the first time the user picks something.
        if (node.graph) loadLibrary().then(() => { if (node._pixPP) render(node); });
      });
      return r;
    };

    const origConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function () {
      const r = origConfigure?.apply(this, arguments);
      render(this);
      return r;
    };

    const origConn = nodeType.prototype.onConnectionsChange;
    nodeType.prototype.onConnectionsChange = function () {
      const r = origConn?.apply(this, arguments);
      render(this);   // DOM only: no saved state, so no loading gate needed (VC#19)
      return r;
    };

    const origResize = nodeType.prototype.onResize;
    nodeType.prototype.onResize = function (size) {
      if (!isVueNodes() && !isGraphLoading()) {
        if (size[0] < MIN_W) size[0] = MIN_W;
      }
      return origResize?.apply(this, arguments);
    };

    const origRemoved = nodeType.prototype.onRemoved;
    nodeType.prototype.onRemoved = function () {
      closePopup();
      this._pixPP = null;
      return origRemoved?.apply(this, arguments);
    };
  },
});

// ---- Run: decide what runs, inject it (VC#9). Subgraph-safe node lookup (Prompt Each's index) ----
function nodeIndex() {
  const index = new Map();
  const visit = (graph) => {
    if (!graph) return;
    for (const n of graph._nodes || graph.nodes || []) {
      if (!n) continue;
      if (n.comfyClass === CLASS || n.type === CLASS) index.set(String(n.id), n);
      const inner = n.subgraph || n.graph || n._graph;
      if (inner && inner !== graph) visit(inner);
    }
  };
  visit(app.graph);
  return index;
}
function findNode(index, promptId) {
  const s = String(promptId);
  if (index.has(s)) return index.get(s);
  const tail = s.includes(":") ? s.slice(s.lastIndexOf(":") + 1) : null;
  return tail && index.has(tail) ? index.get(tail) : null;
}

const origGraphToPrompt = app.graphToPrompt;
app.graphToPrompt = async function (...args) {
  let index = null;
  try {
    index = nodeIndex();
    if (index.size) {
      await loadLibrary();
      // PRE-PASS, before ComfyUI serializes: Random picks now and keeps the pick on the node, so the
      // workflow saved with the picture records which preset made it (improvement 5, Seed's way).
      for (const node of index.values()) {
        if (node.mode === 2 || node.mode === 4) continue;
        const st = readState(node);
        if (st.run !== "random") continue;
        const p = randomPick(st, st.id);
        if (p) { st.id = p.id; st.snap = makeSnap(p); writeState(node, st); render(node); }
      }
    }
  } catch (e) {
    console.error("Pixaroma.PromptPresets: random pick failed", e);
  }
  const result = await origGraphToPrompt.apply(this, args);
  try {
    const prompt = result?.output;
    if (prompt && typeof prompt === "object" && index?.size) {
      for (const key of Object.keys(prompt)) {
        const entry = prompt[key];
        if (!entry || entry.class_type !== CLASS) continue;
        const node = findNode(index, key);
        if (!node) continue;
        entry.inputs = entry.inputs || {};
        entry.inputs.PromptPresetsState = JSON.stringify({ v: 1, items: runItems(readState(node)) });
      }
    }
  } catch (e) {
    console.error("Pixaroma.PromptPresets: graphToPrompt hook failed", e);
  }
  return result;
};
