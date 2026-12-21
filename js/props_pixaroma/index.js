// Props Pixaroma - wiring.
//
// state.mjs holds the saved state, engine.mjs the one shared three.js renderer (it loads the props library,
// library.mjs, only once a Props node exists), ui.mjs the face, editor.mjs the full-screen editor, help.mjs the help.
// At Run, the graphToPrompt hook draws the wired pictures in the browser, uploads them to temp/pixaroma_props and
// injects their names (and the props in words) into the hidden PropsState input. Load 3D's / Pose's pattern
// (load-3d.md #1-#4).

import { app } from "../../../scripts/app.js";
import { api } from "../../../scripts/api.js";
import { isVueNodes, applyAdaptiveCanvasOnly, installZoomRepaint } from "../shared/nodes2.mjs";
import { isGraphLoading } from "../shared/graph_loading.mjs";
import { installCanvasZoomPassthrough } from "../shared/canvas_zoom.mjs";
import { installResizeFloor } from "../shared/resize_floor.mjs";
import { onRendererChange } from "../shared/renderer_switch.mjs";
import { registerNodeHelp } from "../shared/help.mjs";
import { installNodeAccent, registerNodeAccent } from "../shared/node_settings.mjs";
import { capComputeSizeInNodes2 } from "../shared/core_min_size.mjs";
import { uploadRunPictures } from "../shared/run_picture_upload.mjs";
import { stateOf, renderKey } from "./state.mjs";
import { buildFace, renderFace, requestDraw, destroyFace, dropScene, setMsg, placeBand, sceneOf, WIDGET_MIN_H } from "./ui.mjs";
import { loadEngine, capture, cameraFor, onContextRestored } from "./engine.mjs";
import { propText, cameraText } from "./words.mjs";
import { openEditor, closeEditorFor } from "./editor.mjs";
import { PROPS_HELP } from "./help.mjs";

const CLASS = "PixaromaProps";
const HIDDEN_INPUT = "PropsState";
const UI_WIDGET = "pix_props_face";
const CAPTURE_SUBFOLDER = "pixaroma_props";
// output indexes
const OUT = { image: 0, mask: 1, depth: 2, normal: 3, zones: 4, propText: 5, cameraText: 6, width: 7, height: 8 };
const PASSES = ["image", "mask", "depth", "normal", "zones"];
const SUFFIX = { image: "", mask: "_mask", depth: "_depth", normal: "_normal", zones: "_zones" };

// CONSTANTS (Vue Compat #18): a measured value drifts a pixel between save and reload and opens "modified".
const MIN_W = 320;
const MIN_H = 470;
const DEFAULT_W = 380;
const DEFAULT_H = 620;

registerNodeHelp(CLASS, PROPS_HELP);
registerNodeAccent(CLASS, { title: "Props", onChange: (node) => renderFace(node) });

// ── a poll that lets go of nodes that are gone ──
// SLEEP, never destroy (props.md "TAB SWITCH: SLEEP, NEVER DESTROY"): frontend 1.61 KEEPS the node objects of a tab you leave and gives the same
// node back when you return (measured 12-19, onRemoved not called), so a destroyed face stayed an empty grey box.
// Sleep frees the scene and the hooks but keeps the face and its ResizeObserver; the face coming back on the page
// fires the observer, which wakes the node. A node really removed is cleaned up by onRemoved.
const _known = new Set();
let _poll = 0;
function isProps(n) { return n?.comfyClass === CLASS || n?.type === CLASS; }
function sleepNode(n) {
  releaseLive(n, true);
  try { cancelAnimationFrame(n._pixPpsRaf); } catch (_e) { /* none */ }
  n._pixPpsRaf = 0;
  dropScene(n);
  _known.delete(n);
}
function watchNodes() {
  if (_poll) return;
  _poll = setInterval(() => {
    const live = new Set(buildIndex().values());
    for (const n of [..._known]) if (!live.has(n) && !n._pixPpsEls?.root?.isConnected) sleepNode(n);
    if (!live.size && !_known.size) { clearInterval(_poll); _poll = 0; }
  }, 1500);
}

// What a node holds OUTSIDE itself starts only once it is IN a graph (pose.md #5): Ctrl+C, Alt-drag, Clone and
// Convert to subgraph build a clone() that never joins a graph and never gets onRemoved (VC#8).
function liveSetup(node, tries = 0) {
  if (node._pixPpsLive || !node._pixPpsEls) return;
  if (!node.graph) {
    if (tries < 10) setTimeout(() => liveSetup(node, tries + 1), 300);
    return;
  }
  node._pixPpsLive = true;
  _known.add(node);
  const els = node._pixPpsEls;
  node._pixPpsFloorOff = installResizeFloor(els.root, () => WIDGET_MIN_H);
  node._pixPpsZoomOff = installZoomRepaint(node, null, () => requestDraw(node), "_pixPpsZoomRaf");
  if (!node._pixPpsRo) {
    try {
      // also the WAKE of a sleeping node (watchNodes): its face back on the page changes the view's size
      node._pixPpsRo = new ResizeObserver(() => {
        // placeBand: the renderer may have flipped while it slept (its flip hook was off)
        if (!node._pixPpsLive && node._pixPpsEls && node.graph) { liveSetup(node); placeBand(node); renderFace(node); return; }
        requestDraw(node);
      });
      node._pixPpsRo.observe(els.vp);
    } catch (_e) { /* no ResizeObserver: every change still redraws */ }
  }
  node._pixPpsRendererOff = onRendererChange(() => { placeBand(node); requestDraw(node); });
  node._pixPpsRestoreOff = onContextRestored(() => requestDraw(node));
  watchNodes();
  requestDraw(node);
}
function releaseLive(node, keepWake = false) {
  node._pixPpsFloorOff?.(); node._pixPpsFloorOff = null;
  node._pixPpsZoomOff?.(); node._pixPpsZoomOff = null;
  node._pixPpsRendererOff?.(); node._pixPpsRendererOff = null;
  node._pixPpsRestoreOff?.(); node._pixPpsRestoreOff = null;
  if (!keepWake) {
    try { node._pixPpsRo?.disconnect(); } catch (_e) { /* already gone */ }
    node._pixPpsRo = null;
  }
  node._pixPpsLive = false;
}

app.registerExtension({
  name: "Pixaroma.Props",

  beforeRegisterNodeDef(nodeType, nodeData) {
    if (nodeData?.name !== CLASS) return;
    if (nodeType.prototype._pixPropsPatched) return;
    nodeType.prototype._pixPropsPatched = true;
    capComputeSizeInNodes2(nodeType);

    const _created = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function () {
      const r = _created?.apply(this, arguments);
      const node = this;
      const root = buildFace(node, (n) => openEditor(n));
      // a UNIQUE widget type, added LAST so saved widgets_values keep their order (Vue Compat #23)
      const w = node.addDOMWidget(UI_WIDGET, "pixaroma_props", root, { serialize: false, getMinHeight: () => WIDGET_MIN_H });
      w.serialize = false;
      applyAdaptiveCanvasOnly(w);
      w.computeLayoutSize = () => ({ minHeight: WIDGET_MIN_H, minWidth: 1 });
      installCanvasZoomPassthrough(root);
      installNodeAccent(node, root);
      // fresh size, SYNCHRONOUSLY: configure() runs straight after and restores a saved one (convention #9)
      if (!Array.isArray(node.size)) node.size = [DEFAULT_W, DEFAULT_H];
      node.size[0] = DEFAULT_W;
      node.size[1] = DEFAULT_H;
      // DOM only: the state is read from node.properties (a fresh node has none = the defaults), never written here
      queueMicrotask(() => { renderFace(node); liveSetup(node); });
      return r;
    };

    const _configure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function () {
      const r = _configure?.apply(this, arguments);
      renderFace(this);   // DOM + the engine only, nothing serialized (Vue Compat #18)
      return r;
    };

    // Classic-only clamps; in Nodes 2.0 the size lives in the Vue layout store
    const _resize = nodeType.prototype.onResize;
    nodeType.prototype.onResize = function (size) {
      if (!isVueNodes() && !isGraphLoading()) {
        if (size[0] < MIN_W) size[0] = MIN_W;
        if (size[1] < MIN_H) size[1] = MIN_H;
      }
      return _resize?.apply(this, arguments);
    };
    const _draw = nodeType.prototype.onDrawForeground;
    nodeType.prototype.onDrawForeground = function () {
      if (!isVueNodes() && !isGraphLoading()) {
        if (this.size[0] < MIN_W) this.size[0] = MIN_W;
        if (this.size[1] < MIN_H) this.size[1] = MIN_H;
      }
      return _draw?.apply(this, arguments);
    };

    const _removed = nodeType.prototype.onRemoved;
    nodeType.prototype.onRemoved = function () {
      closeEditorFor(this);
      releaseLive(this);
      destroyFace(this);
      _known.delete(this);
      return _removed?.apply(this, arguments);
    };
  },
});

// ── graphToPrompt: draw the pictures, upload them, inject the names. INJECT ONLY, never prune. ──
// Keyed by everything that changes the pictures: an unchanged scene is not drawn and uploaded again, the names are
// deterministic so the prompt is identical run to run and ComfyUI's cache holds. Cleared when the server reconnects
// (a restart empties temp/).
const _uploaded = new Map();
api.addEventListener("reconnected", () => _uploaded.clear());

function buildIndex() {
  const index = new Map();
  const seen = new Set();
  const visit = (graph, prefix) => {
    if (!graph || seen.has(graph)) return;
    seen.add(graph);
    for (const n of graph._nodes || graph.nodes || []) {
      if (!n) continue;
      if (isProps(n)) {
        // the COMPOSITE id ("5:12" inside a subgraph), so a top-level node and a subgraph node sharing a local id
        // cannot swap pictures
        index.set(prefix + String(n.id), n);
        if (!index.has(String(n.id))) index.set(String(n.id), n);
      }
      if (n.subgraph) visit(n.subgraph, prefix + String(n.id) + ":");
    }
  };
  visit(app.graph, "");
  return index;
}
function findNode(index, id) {
  const s = String(id);
  if (index.has(s)) return index.get(s);
  const tail = s.includes(":") ? s.slice(s.lastIndexOf(":") + 1) : null;
  return tail && index.has(tail) ? index.get(tail) : null;
}
function linked(node, i) {
  const o = node?.outputs?.[i];
  return !!(o && Array.isArray(o.links) && o.links.length);
}

// Only what something downstream reads is sent, so nothing else can change this node's cache key.
async function runState(node) {
  if (!node) return {};
  const wants = {};
  for (const p of PASSES) wants[p] = linked(node, OUT[p]);
  const wantPics = PASSES.some((p) => wants[p]);
  const wantText = linked(node, OUT.propText) || linked(node, OUT.cameraText);
  const wantSize = linked(node, OUT.width) || linked(node, OUT.height);
  if (!wantPics && !wantText && !wantSize) return {};
  const st = stateOf(node);   // read ONCE: it names the files, is what gets drawn, and is the size sent
  const out = wantSize ? { w: st.w, h: st.h } : {};
  if (!wantPics && !wantText) return out;
  try {
    await loadEngine();
    const key = renderKey(st);
    const hit = _uploaded.get(key) || {};
    const missing = PASSES.filter((p) => wants[p] && !hit[p]);
    const got = { ...hit };
    if (missing.length || (wantText && got.prop_text == null)) {
      const sc = sceneOf(node, st);
      const c = cameraFor(sc, st.cam, st.w / st.h, st.shadow);
      got.prop_text = propText(sc, c);
      got.camera_text = cameraText(sc, st.cam, c.el);
      if (missing.length) {
        // every wired pass is drawn, not only the missing ones: a server that renames a file needs them all again under
        // one fresh key (run_picture_upload.mjs), and Python refuses pictures of one Run with different keys
        const wired = PASSES.filter((p) => wants[p]);
        const shot = await capture(sc, st, Object.fromEntries(wired.map((p) => [p, true])));
        const sent = await uploadRunPictures(shot, missing, wired, got.fileKey || key,
          (k, p) => `props_${k}${SUFFIX[p]}.png`, CAPTURE_SUBFOLDER);
        if (sent.key !== got.fileKey) for (const p of PASSES) delete got[p];
        Object.assign(got, sent.names, { fileKey: sent.key });
      }
      _uploaded.set(key, got);
      while (_uploaded.size > 64) _uploaded.delete(_uploaded.keys().next().value);
    }
    for (const p of PASSES) if (wants[p]) out[p] = got[p];
    if (wantPics) { out.w = st.w; out.h = st.h; }
    if (wantText) { out.prop_text = got.prop_text; out.camera_text = got.camera_text; }
    return out;
  } catch (e) {
    console.warn("[Pixaroma.Props] the pictures could not be made", e);
    setMsg(node, `The pictures could not be made: ${e?.message || e}`, true);
    return out;
  }
}

const _origGraphToPrompt_fn = app.graphToPrompt;
const _origGraphToPrompt = (...a) => _origGraphToPrompt_fn.apply(app, a);
app.graphToPrompt = async function (...args) {
  const result = await _origGraphToPrompt(...args);
  try {
    const out = result?.output;
    if (out) {
      let index = null;
      for (const id in out) {
        const entry = out[id];
        if (!entry || entry.class_type !== CLASS) continue;
        if (!index) index = buildIndex();
        entry.inputs = entry.inputs || {};
        entry.inputs[HIDDEN_INPUT] = JSON.stringify(await runState(findNode(index, id)));
      }
    }
  } catch (e) {
    console.error("[Pixaroma.Props] inject failed", e);
  }
  return result;
};
