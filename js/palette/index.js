// Palette Pixaroma: finds the main colors of a picture, changes single ones, or moves a picture to given colors.
// Patterns: .claude/patterns/palette.md. The maths is in nodes/_palette_helpers.py.
import { app } from "../../../scripts/app.js";
import {
  applyAdaptiveCanvasOnly, installCanvasZoomPassthrough, installNativeTextMenu, installNodeAccent, registerNodeAccent,
  registerNodeHelp, notifyGraphChanged, isVueNodes,
} from "../shared/index.mjs";
import { isGraphLoading } from "../shared/graph_loading.mjs";
import { capComputeSizeInNodes2, growToCoreMinHeight } from "../shared/core_min_size.mjs";
import { installResizeFloor } from "../shared/resize_floor.mjs";
import { runTab, eachRestoredOutput } from "../shared/run_tab.mjs";
import { passComfyShortcut } from "../shared/text_shortcuts.mjs";
import { labelFromNodeTitle } from "../shared/widget_label.mjs";
import { openPixaromaColorPickerPopup } from "../shared/color_picker.mjs";
import { FACE_MIN_H, buildFace, flash, flashRow, injectCSS, paintChanges, paintColors } from "./face.mjs";
import { MIN_COLORS, MAX_COLORS, changeRows, parseHexList, readState, resultOf, shownColors, storeResult, writeState } from "./state.mjs";
import { PALETTE_HELP } from "./help.mjs";

const CLASS = "PixaromaPalette";
const MIN_W = 280;
const DEFAULT_W = 340;
const DEFAULT_H = 532;

registerNodeHelp(CLASS, PALETTE_HELP);
registerNodeAccent(CLASS, { title: "Palette" });

function toast(detail, severity = "info") {
  try {
    app.extensionManager?.toast?.add({ severity, summary: "Palette", detail, life: 5000 });
  } catch (_e) { /* a missing toast never breaks the node */ }
}

async function copyText(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    done();
  } catch (_e) {
    toast(`The browser did not allow copying. The text: ${text}`, "warn");
  }
}

const isWired = (node) => node.inputs?.find((i) => i.name === "colors")?.link != null;
// A wire from a MUTED node (or an unwired subgraph input) brings nothing: ComfyUI drops it from the prompt and the node
// runs in its own mode. The Run hook sees that and sets _pixPltWireDead, until the wires change.
const locksByWire = (node) => isWired(node) && !node._pixPltWireDead;

function render(node) {
  const ui = node._pixPlt;
  if (!ui) return;
  const st = readState(node);
  const wired = locksByWire(node);
  const mode = wired ? "lock" : st.mode;   // derived, never written: Python decides the same way
  const isLock = mode === "lock", isChange = mode === "change";
  const show = (e, on) => { e.style.display = on ? "" : "none"; };
  const press = (b, on) => { b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); };
  press(ui.find, mode === "find");
  press(ui.change, isChange);
  press(ui.lock, isLock);
  ui.find.disabled = ui.change.disabled = wired;
  ui.find.title = wired ? "Unplug the colors input to find colors" : "Find the main colors of the picture";
  ui.change.title = wired ? "Unplug the colors input to change single colors" : "Change single colors of the picture, the rest stays as it is";
  show(ui.count.row, !isLock);
  show(ui.ta, isLock);
  show(ui.looks, isLock);
  show(ui.strength.row, isLock);
  show(ui.reach.row, isChange);
  show(ui.btns, mode === "find");
  show(ui.clearRow, isChange);
  ui.clear.disabled = st.changes.length === 0;
  for (const [s, v] of [[ui.count, st.count], [ui.strength, st.strength], [ui.reach, st.reach]]) {
    s.range.value = v;
    if (document.activeElement !== s.num) s.num.value = v;
  }
  press(ui.shade, st.look === "shade");
  press(ui.flat, st.look === "flat");
  if (ui.ta.value !== st.text) ui.ta.value = st.text;
  ui.ta.disabled = wired;
  ui.ta.placeholder = "Your colors, for example:\n#f66744 #1d2d50 #fff4e6";
  ui.ta.title = wired ? "The colors come from the wire. Unplug it to type your own." : "Hex codes, with any text around them";

  const { colors, stale } = shownColors(node, isChange ? "find" : mode, wired);
  const rows = isChange ? changeRows(node) : colors;
  if (isChange) paintChanges(ui, rows, stale);
  else paintColors(ui, colors, stale);
  show(ui.bar, colors.length > 0);
  show(ui.list, rows.length > 0);
  show(ui.empty, rows.length === 0);
  ui.empty.textContent = isChange ? "Run to see the colors of the picture, then click the one to change." : !isLock ? "Run to see the colors of the picture."
    : wired ? "Run to see the colors from the wire." : "Type or paste your hex codes above.";
  ui.copyHex.disabled = ui.copyNames.disabled = ui.use.disabled = colors.length === 0;
}

function wireSlider(node, s, key, lo, hi) {
  const set = (v) => { writeState(node, { [key]: v }); render(node); };
  s.range.addEventListener("input", () => set(Number(s.range.value)));
  const commit = () => {
    const n = Math.round(Number(s.num.value));
    if (s.num.value.trim() !== "" && Number.isFinite(n)) {
      const v = Math.min(hi, Math.max(lo, n));
      if (v !== readState(node)[key]) { set(v); notifyGraphChanged(); }
    }
    s.num.value = readState(node)[key];
  };
  s.num.addEventListener("change", commit);
  s.num.addEventListener("focus", () => s.num.select());
  s.num.addEventListener("keydown", (e) => {
    if (passComfyShortcut(e, s.num, { blur: true })) return;
    e.stopPropagation();
    if (e.key === "Enter") s.num.blur();
  });
}

// One color picker for all Palette nodes. It also closes when a workflow loads: Ctrl+Z rebuilds the nodes without
// onRemoved, and a picker left open would write to a node that is gone.
let picker = null;   // { node, close }
function closePicker(node) {
  if (!picker || (node && picker.node !== node)) return;
  try { picker.close(); } catch (_e) { /* already gone */ }
  picker = null;
}

// Picking the old color again (or Reset) takes the change away.
function setChange(node, from, to) {
  const list = readState(node).changes.map((c) => [...c]);
  const at = list.findIndex((c) => c[0] === from);
  const hex = parseHexList(to || "")[0];
  if (!hex || hex === from) { if (at >= 0) list.splice(at, 1); }
  else if (at >= 0) list[at][1] = hex;
  else list.push([from, hex]);
  writeState(node, { changes: list });
  render(node);
}

function openPicker(node, anchor, from) {
  closePicker();
  const pop = openPixaromaColorPickerPopup(anchor, {
    initialColor: readState(node).changes.find((c) => c[0] === from)?.[1] || from,
    wide: true,
    resetColor: from,
    onPick: (c) => setChange(node, from, c),
  });
  picker = { node, close: pop.close };
}

function wireFace(node) {
  const ui = node._pixPlt;
  const set = (patch) => { closePicker(node); writeState(node, patch); render(node); };
  ui.find.addEventListener("click", () => set({ mode: "find" }));
  ui.change.addEventListener("click", () => set({ mode: "change" }));
  ui.clear.addEventListener("click", () => set({ changes: [] }));
  wireSlider(node, ui.reach, "reach", 0, 100);
  // a click on Lock while a wire already holds it changes nothing: unplugging goes back to how it was
  ui.lock.addEventListener("click", () => { if (!locksByWire(node)) set({ mode: "lock" }); });
  ui.shade.addEventListener("click", () => set({ look: "shade" }));
  ui.flat.addEventListener("click", () => set({ look: "flat" }));
  wireSlider(node, ui.count, "count", MIN_COLORS, MAX_COLORS);
  wireSlider(node, ui.strength, "strength", 0, 100);
  ui.ta.addEventListener("input", () => set({ text: ui.ta.value }));
  ui.ta.addEventListener("keydown", (e) => { if (passComfyShortcut(e, ui.ta)) return; e.stopPropagation(); });
  ui.list.addEventListener("click", (e) => {
    const x = e.target.closest(".pix-plt-x"), open = e.target.closest(".pix-plt-open");
    if (x) { closePicker(node); setChange(node, x.dataset.drop, null); return; }
    if (open) { openPicker(node, open, open.dataset.from); return; }
    const row = e.target.closest(".pix-plt-row");
    if (row) copyText(row.dataset.hex, () => flashRow(row));
  });
  const all = (i) => (resultOf(node, "find")?.colors || []).map((c) => c[i]).join(", ");
  ui.copyHex.addEventListener("click", () => copyText(all(0), () => flash(ui.copyHex)));
  ui.copyNames.addEventListener("click", () => copyText(all(1), () => flash(ui.copyNames)));
  ui.use.addEventListener("click", () => {
    const now = readState(node).text.trim();
    const next = all(0);
    set({ mode: "lock", text: next });
    if (now && parseHexList(now).join(", ") !== next) toast("Your typed colors were replaced. Ctrl+Z brings them back.");
  });
  // a drag on a slider or a text selection must not move the node (Nodes 2.0)
  for (const e of [ui.count.range, ui.strength.range, ui.reach.range, ui.count.num, ui.strength.num, ui.reach.num, ui.ta]) {
    e.addEventListener("pointerdown", (ev) => ev.stopPropagation());
  }
}

function applyOutput(node, output) {
  const data = output?.pixaroma_palette?.[0];
  if (!data) return;
  storeResult(node, data);
  render(node);
}

app.registerExtension({
  name: "Pixaroma.Palette",

  // A Run that ended while another workflow tab was open (js/shared/run_tab.mjs).
  onNodeOutputsUpdated(nodeOutputs) {
    eachRestoredOutput(nodeOutputs, CLASS, (node, output) => applyOutput(node, output));
  },

  beforeRegisterNodeDef(nodeType, nodeData) {
    if (nodeData.name !== CLASS || nodeType.prototype._pixPltPatched) return;
    const proto = nodeType.prototype;
    proto._pixPltPatched = true;
    capComputeSizeInNodes2(nodeType);

    const origCreated = proto.onNodeCreated;
    proto.onNodeCreated = function () {
      const r = origCreated?.apply(this, arguments);
      const node = this;
      const bornInLoad = isGraphLoading();
      injectCSS();
      node._pixPlt = buildFace();
      const root = node._pixPlt.root;
      installCanvasZoomPassthrough(root);
      installNativeTextMenu(root);
      const widget = node.addDOMWidget("palette", "pixaroma_palette", root, {
        serialize: false, hideOnZoom: false, getMinHeight: () => FACE_MIN_H,   // a CONSTANT (VC#18)
      });
      widget.serialize = false;
      applyAdaptiveCanvasOnly(widget);
      widget.computeLayoutSize = () => ({ minHeight: FACE_MIN_H, minWidth: 1 });
      labelFromNodeTitle(node, widget);
      installNodeAccent(node, root);
      wireFace(node);
      if (!bornInLoad) {
        if (node.size[0] < DEFAULT_W) node.size[0] = DEFAULT_W;
        if (node.size[1] < DEFAULT_H) node.size[1] = DEFAULT_H;
        if (!isVueNodes()) growToCoreMinHeight(node);
      }
      queueMicrotask(() => render(node));
      return r;
    };

    // A window listener only for a node that joins a graph: a Ctrl+C clone never gets onRemoved.
    const origAdded = proto.onAdded;
    proto.onAdded = function () {
      const r = origAdded?.apply(this, arguments);
      if (this._pixPlt && !this._pixPltFloorOff) {
        this._pixPltFloorOff = installResizeFloor(this._pixPlt.root, () => FACE_MIN_H);
      }
      return r;
    };

    const origConfigure = proto.onConfigure;
    proto.onConfigure = function () {
      const r = origConfigure?.apply(this, arguments);
      if (isGraphLoading()) closePicker();
      queueMicrotask(() => render(this));
      return r;
    };

    // Only repaints (nothing is written), so it is safe in the load and paste replays.
    const origConn = proto.onConnectionsChange;
    proto.onConnectionsChange = function () {
      const r = origConn?.apply(this, arguments);
      this._pixPltWireDead = false;
      queueMicrotask(() => render(this));
      return r;
    };

    const origResize = proto.onResize;
    proto.onResize = function () {
      if (!isVueNodes() && !isGraphLoading() && this.size[0] < MIN_W) this.size[0] = MIN_W;
      return origResize?.apply(this, arguments);
    };

    const origExecuted = proto.onExecuted;
    proto.onExecuted = function (output) {
      const r = origExecuted?.apply(this, arguments);
      queueMicrotask(() => {
        try {
          if (runTab(output) !== "other") applyOutput(this, output);
        } catch (e) {
          console.warn("[Palette Pixaroma] could not show the colors:", (e && e.message) || e);
        }
      });
      return r;
    };

    const origRemoved = proto.onRemoved;
    proto.onRemoved = function () {
      closePicker(this);
      this._pixPltFloorOff?.();
      this._pixPltFloorOff = null;
      return origRemoved?.apply(this, arguments);
    };
  },
});

// ---- Run: the settings travel in the prompt as the hidden state (VC#9), nodes inside subgraphs included ----
function nodeIndex() {
  const index = new Map();
  const visit = (graph) => {
    for (const n of graph?._nodes || graph?.nodes || []) {
      if (!n) continue;
      if (n.comfyClass === CLASS || n.type === CLASS) index.set(String(n.id), n);
      if (n.subgraph && n.subgraph !== graph) visit(n.subgraph);
    }
  };
  visit(app.rootGraph || app.graph);
  return index;
}

// Only what this mode uses: a setting of the other mode must not make an unchanged Run work again.
function promptState(node) {
  const { mode, count, text, look, strength, changes, reach } = readState(node);
  if (isWired(node)) return { mode, count, text: parseHexList(text).join(" "), look, strength, changes, reach };
  if (mode === "change") return changes.length ? { mode, count, changes, reach } : { mode, count };
  return mode === "lock" ? { mode, text: parseHexList(text).join(" "), look, strength } : { mode, count };
}

const origGraphToPrompt = app.graphToPrompt;
app.graphToPrompt = async function (...args) {
  const result = await origGraphToPrompt.apply(this, args);
  try {
    let index = null;
    for (const [id, entry] of Object.entries(result?.output || {})) {
      if (entry?.class_type !== CLASS) continue;
      index ??= nodeIndex();
      const node = index.get(id) || index.get(id.slice(id.lastIndexOf(":") + 1));   // "12:5" = node 5 in subgraph 12
      if (!node) continue;
      const dead = isWired(node) && !("colors" in (entry.inputs || {}));
      if (dead !== !!node._pixPltWireDead) { node._pixPltWireDead = dead; render(node); }
      entry.inputs = { ...entry.inputs, PaletteState: JSON.stringify(promptState(node)) };
    }
  } catch (e) {
    console.error("Pixaroma.Palette: graphToPrompt hook failed", e);
  }
  return result;
};
