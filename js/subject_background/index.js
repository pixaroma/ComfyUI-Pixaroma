// Subject and Background Pixaroma: two text boxes, two outputs, for feeding several Prompt Presets nodes with the
// same subject and background. Patterns: .claude/patterns/subject-background.md.
import { app } from "../../../scripts/app.js";
import {
  applyAdaptiveCanvasOnly, installCanvasZoomPassthrough, installNativeTextMenu, installNodeAccent, registerNodeAccent,
  registerNodeHelp, notifyGraphChanged, isVueNodes,
} from "../shared/index.mjs";
import { isGraphLoading } from "../shared/graph_loading.mjs";
import { capComputeSizeInNodes2, growToCoreMinHeight } from "../shared/core_min_size.mjs";
import { followSpellcheck } from "../shared/spellcheck.mjs";
import { passComfyShortcut } from "../shared/text_shortcuts.mjs";
import { labelFromNodeTitle } from "../shared/widget_label.mjs";
import { injectCSS, buildFace, flash, WIDGET_MIN_H } from "./face.mjs";
import { SUBJECT_BACKGROUND_HELP } from "./help.mjs";

const CLASS = "PixaromaSubjectBackground";
const PROP = "pixSubjectBackground";
const KEYS = ["subject", "background"];
const MIN_W = 240;
const DEFAULT_W = 340;
const DEFAULT_H = 260;

registerNodeHelp(CLASS, SUBJECT_BACKGROUND_HELP);
registerNodeAccent(CLASS, { title: "Subject and Background" });

function toast(detail, severity = "info") {
  try {
    app.extensionManager?.toast?.add({ severity, summary: "Subject and Background", detail, life: 4000 });
  } catch (_e) { /* a missing toast never breaks the node */ }
}

// Always a fresh { subject, background } of plain strings; never writes (VC#18).
function readState(node) {
  const raw = node?.properties?.[PROP];
  return Object.fromEntries(KEYS.map((k) => [k, typeof raw?.[k] === "string" ? raw[k] : ""]));
}

function writeBox(node, key, value) {
  const st = readState(node);
  if (st[key] === value) return;
  st[key] = value;
  if (!node.properties) node.properties = {};
  node.properties[PROP] = st;
}

function render(node) {
  const F = node._pixSbg;
  if (!F) return;
  const st = readState(node);
  for (const k of KEYS) {
    const { ta, copy, clear } = F.boxes[k];
    if (ta.value !== st[k]) ta.value = st[k];
    copy.disabled = clear.disabled = !ta.value;
  }
}

function wireBox(node, key) {
  const { ta, copy, paste, clear } = node._pixSbg.boxes[key];
  followSpellcheck(ta);
  const set = (v) => { writeBox(node, key, v); render(node); notifyGraphChanged(); };
  ta.addEventListener("input", () => { writeBox(node, key, ta.value); copy.disabled = clear.disabled = !ta.value; });
  ta.addEventListener("change", () => notifyGraphChanged());
  ta.addEventListener("keydown", (e) => { if (passComfyShortcut(e, ta, { arrows: true })) return; e.stopPropagation(); });
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(ta.value);
      flash(copy);
    } catch (_e) {
      ta.focus();
      ta.select();
      toast("The browser did not allow copying. The text is selected: press Ctrl+C.", "warn");
    }
  });
  paste.addEventListener("click", async () => {
    try {
      if (!navigator.clipboard?.readText) throw new Error("no clipboard");
      const txt = (await navigator.clipboard.readText()).replace(/\r\n?/g, "\n").trim();
      // empty = an empty clipboard OR a picture on it: never wipe the box for that (UI#2)
      if (!txt) { toast("There is no text to paste."); return; }
      set(txt);
      flash(paste);
    } catch (_e) {
      ta.focus();
      toast("The browser did not allow reading the clipboard. Click in the box and press Ctrl+V.", "warn");
    }
  });
  clear.addEventListener("click", () => { set(""); ta.focus(); });
}

app.registerExtension({
  name: "Pixaroma.SubjectBackground",
  beforeRegisterNodeDef(nodeType, nodeData) {
    if (nodeData.name !== CLASS) return;
    capComputeSizeInNodes2(nodeType);

    const origCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function () {
      const r = origCreated?.apply(this, arguments);
      const node = this;
      // a saved node gets its own size back in configure()
      if (node.size[0] < DEFAULT_W) node.size[0] = DEFAULT_W;
      if (node.size[1] < DEFAULT_H) node.size[1] = DEFAULT_H;
      const bornInLoad = isGraphLoading();
      queueMicrotask(() => {
        injectCSS();
        node._pixSbg = buildFace();
        const root = node._pixSbg.root;
        installCanvasZoomPassthrough(root);
        installNativeTextMenu(root);
        installNodeAccent(node, root);
        const widget = node.addDOMWidget("texts", "pixaroma_subject_background", root, {
          serialize: false,
          getMinHeight: () => WIDGET_MIN_H,   // a CONSTANT (VC#18): never the live content
        });
        applyAdaptiveCanvasOnly(widget);
        labelFromNodeTitle(node, widget);   // App mode shows the node's title, not the widget's name
        for (const k of KEYS) wireBox(node, k);
        // A fresh drop only: core's own height, so the first Ctrl+Z cannot grow it (VC#28)
        if (!bornInLoad && !isGraphLoading() && !isVueNodes()) growToCoreMinHeight(node);
        render(node);
      });
      return r;
    };

    const origConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function () {
      const r = origConfigure?.apply(this, arguments);
      render(this);
      return r;
    };

    const origResize = nodeType.prototype.onResize;
    nodeType.prototype.onResize = function (size) {
      if (!isVueNodes() && !isGraphLoading() && size[0] < MIN_W) size[0] = MIN_W;
      return origResize?.apply(this, arguments);
    };

    const origRemoved = nodeType.prototype.onRemoved;
    nodeType.prototype.onRemoved = function () {
      this._pixSbg = null;
      return origRemoved?.apply(this, arguments);
    };
  },
});

// ---- Run: the two texts travel in the prompt as the hidden state (VC#9), nodes inside subgraphs included ----
function nodeIndex() {
  const index = new Map();
  const visit = (graph) => {
    for (const n of graph?._nodes || graph?.nodes || []) {
      if (!n) continue;
      if (n.comfyClass === CLASS || n.type === CLASS) index.set(String(n.id), n);
      if (n.subgraph && n.subgraph !== graph) visit(n.subgraph);
    }
  };
  visit(app.graph);
  return index;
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
      entry.inputs = { ...entry.inputs, SubjectBackgroundState: JSON.stringify(readState(node)) };
    }
  } catch (e) {
    console.error("Pixaroma.SubjectBackground: graphToPrompt hook failed", e);
  }
  return result;
};
