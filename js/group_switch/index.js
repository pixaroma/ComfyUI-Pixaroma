import { app } from "../../../scripts/app.js";
import { installCanvasZoomPassthrough } from "../shared/canvas_zoom.mjs";
import { isVueNodes, applyAdaptiveCanvasOnly } from "../shared/nodes2.mjs";
import { installResizeFloor } from "../shared/resize_floor.mjs";
import { isGraphLoading } from "../shared/graph_loading.mjs";
import { capComputeSizeInNodes2 } from "../shared/core_min_size.mjs";
import { notifyGraphChanged } from "../shared/graph_changed.mjs";
import { passComfyShortcut } from "../shared/text_shortcuts.mjs";
import {
  registerNodeSettings, createAccentSection, applyAccent, installNodeAccent,
} from "../shared/node_settings.mjs";
import { registerNodeHelp } from "../shared/help.mjs";

// ╔══════════════════════════════════════════════════════════════════════╗
// ║  Group Switch Pixaroma — on/off switches for Pixaroma Groups           ║
// ╚══════════════════════════════════════════════════════════════════════╝
//
// A compact, frontend-only control node: it lists the Pixaroma Groups you
// choose and gives each one an on/off switch that mutes or bypasses every node
// in that group. It talks to the group system ONLY through the
// window.PixaromaPixGroup bridge (js/pixgroup), reading the LIVE group state so
// it stays in sync with the group's own header buttons and with other switches.
//
// • The node body is just the switches (small). Everything else (Mute vs
//   Bypass, which groups, the switching rule) lives in a floating settings
//   panel opened from the gear or the node's right-click menu.
// • State is stored on node.properties.groupSwitchState — serialized natively
//   into the workflow, restored on load. The node never executes in Python.

const BRAND = "#f66744";
const NODE_NAME = "PixaromaGroupSwitch";
const STATE_PROP = "groupSwitchState";
const NODE_W = 250;        // default body width on a fresh drop
const MIN_W = 120;         // resize floor — width shrinks to here (names then ellipsis-clip)
const MIN_BODY = 44;       // floor so an empty body never collapses

// Deterministic body-height constants — MUST match the CSS row metrics below.
// Computing the height from the ROW COUNT (known synchronously) instead of
// measuring the DOM keeps the node TIGHT (no extra space), byte-stable across
// save/load (no dirty-on-load), and free of the 1-frame "a row overflows the
// node" lag that a measure-then-rAF snap has.
const ROW_H = 30;          // .pix-gs-row total height
const ROW_GAP = 1;         // .pix-gs-list row gap
const TOP_H = 32;          // .pix-gs-top strip (mute tag + gear) — measured
const LIST_PAD = 6;        // .pix-gs-list bottom padding + a 2px hair
const ROOT_PAD = 4;        // .pix-gs-root vertical padding (2 + 2)
const HINT_H = 60;         // empty / "no groups" hint (2 lines + 10px pad + list pad)
const VUE_CHROME = 52;     // Nodes 2.0 FALLBACK only, before a body is laid out:
                           // node.size[1] - bodyHeight. The real value is MEASURED
                           // (vueChrome): 52 was an older frontend's value, 42 on
                           // 1.58.7 (chip a footer), 18 on 1.61 (chip above it).
const VUE_FRAME_OVER_SIZE = 30; // the rendered .lg-node is node.size[1] + the 30px title

const DEFAULT_STATE = {
  version: 1,
  action: "bypass",        // "mute" | "bypass" — Bypass default (more common per user feedback)
  scope: "all",            // "all" | "pick"
  picked: [],              // group ids (scope === "pick")
  sort: "position",        // "position" | "name" | "color" | "manual"
  restriction: "any",      // "any" | "one" | "always"
  nested: "follow",        // "follow" | "own" - groups inside a group switch with it, or keep their own on / off
  // NOT a default key on purpose: `order` (group ids, the user's own row order for
  // sort === "manual") is written only when Manual is picked or a row is moved, so
  // a switch that never used Manual saves exactly what it saved before.
};

// ── tiny inline icons for the Manual order list (currentColor) ─────────────
const GRIP_SVG = '<svg viewBox="0 0 10 14" width="10" height="14" fill="currentColor"><circle cx="3" cy="3" r="1.3"></circle><circle cx="7" cy="3" r="1.3"></circle><circle cx="3" cy="7" r="1.3"></circle><circle cx="7" cy="7" r="1.3"></circle><circle cx="3" cy="11" r="1.3"></circle><circle cx="7" cy="11" r="1.3"></circle></svg>';
const UP_SVG = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"></path></svg>';
const DOWN_SVG = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"></path></svg>';

// ── tiny inline icons (currentColor) ──────────────────────────────────────
const GEAR_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>';
const SEARCH_SVG = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="M21 21l-4.3-4.3"></path></svg>';
// The jump arrow, drawn by the user. Solid rather than stroked: at 13px on a node
// row a stroked arrow thins out, and the rest of assets/icons/ui is solid too.
// currentColor, so one string covers rest / hover / a switched-off row.
const JUMP_SVG = '<svg viewBox="0 0 64 64" width="13" height="13" fill="currentColor">'
  + '<path transform="translate(1.3 8.505)" d="M25.87,35.5H4.48C2.16,35.49,0,33.74,0,31.31v-14.17c0-1.98,1.9-4.24,4.01-4.25h27.57l.13-7.21c.07-3.8,3.66-6.19,7.26-5.58,2.06.35,3.27,1.61,4.66,3.02l15.97,16.25c3.13,3.18,1.8,7.7-1.13,10.45l-16.88,15.88c-1.68,1.58-4.36,1.58-6.33.71-1.73-.76-3.44-2.71-3.57-4.93-.12-1.96-.07-3.87-.09-5.86l-5.73-.1Z"/></svg>';
// Also saved as assets/icons/ui/arrow-right.svg for anything else that wants it.


// ── DOM helpers ───────────────────────────────────────────────────────────
function el(tag, cls) { const e = document.createElement(tag); if (cls) e.className = cls; return e; }
function bridge() { return window.PixaromaPixGroup || null; }

// ── state ─────────────────────────────────────────────────────────────────
function readState(node) {
  const s = node.properties && node.properties[STATE_PROP];
  return { ...DEFAULT_STATE, ...(s && typeof s === "object" ? s : {}) };
}
function writeState(node, patch) {
  const next = { ...readState(node), ...patch };
  if (!node.properties) node.properties = {};
  node.properties[STATE_PROP] = next;
  return next;
}

// ── group resolution (decorate with dup-name numbers, sort, scope) ─────────
// Numbering is computed in the BASE (canvas/position) order so a group's number
// is stable no matter how the list is sorted.
function decoratedGroups(node) {
  const b = bridge();
  if (!b || typeof b.listGroups !== "function") return [];
  const st = readState(node);
  let groups = b.listGroups() || [];
  const nameCount = {};
  for (const g of groups) nameCount[g.title] = (nameCount[g.title] || 0) + 1;
  const seen = {};
  groups = groups.map((g) => {
    let num = 0;
    if (nameCount[g.title] > 1) { seen[g.title] = (seen[g.title] || 0) + 1; num = seen[g.title]; }
    return { id: g.id, title: g.title, color: g.color, num, label: num ? g.title + " " + num : g.title };
  });
  if (st.sort === "name") groups.sort((a, b2) => a.label.localeCompare(b2.label));
  else if (st.sort === "color") groups.sort((a, b2) => (a.color || "").localeCompare(b2.color || "") || a.label.localeCompare(b2.label));
  else if (st.sort === "manual") {
    // The user's own order (Discord 2026-11-19). A group not in it yet (made
    // later) goes after the ordered ones, in canvas position order: sort() is
    // stable, so equal ranks keep the base order.
    const rank = new Map();
    (Array.isArray(st.order) ? st.order : []).forEach((id, i) => { if (!rank.has(id)) rank.set(id, i); });
    const LAST = Number.MAX_SAFE_INTEGER;
    groups.sort((a, b2) => (rank.has(a.id) ? rank.get(a.id) : LAST) - (rank.has(b2.id) ? rank.get(b2.id) : LAST));
  }
  return groups;
}
function visibleGroups(node) {
  const st = readState(node);
  const all = decoratedGroups(node);
  if (st.scope !== "pick") return all;
  const set = new Set(st.picked || []);
  return all.filter((g) => set.has(g.id));
}

// ── groups inside groups ──────────────────────────────────────────────────
// Membership is geometric, so a group drawn inside another one holds some of
// the outer group's nodes. "follow" (the default) switches them with the outer
// group, as rgthree does. "own" (Discord 2026-11-01, "I very hope that this is
// an option toggle") leaves them to their own switch: each group then switches
// only the nodes that are not in a group nested inside it. Nested = every one
// of its nodes is also the outer group's and the outer has more (the nodes the
// switch acts on, so a folded group, whose box is just the bar, still counts).
// A group made only of nested groups has no nodes of its own and keeps
// switching all of them. Every group on the canvas counts, listed here or not.
// Built once per operation (membership does not depend on on / off) and null
// in "follow", so that path calls the bridge exactly as before.
function nestCtx(node) {
  if (readState(node).nested !== "own") return null;
  const b = bridge();
  if (!b || typeof b.groupMemberIds !== "function" || typeof b.listGroups !== "function") return null;
  const sets = new Map();
  for (const g of b.listGroups() || []) sets.set(g.id, new Set(b.groupMemberIds(g.id) || []));
  const skip = new Map();
  for (const [id, mine] of sets) {
    const out = new Set();
    for (const [oid, theirs] of sets) {
      if (oid === id || !theirs.size || theirs.size >= mine.size) continue;
      let inside = true;
      for (const n of theirs) if (!mine.has(n)) { inside = false; break; }
      if (inside) for (const n of theirs) out.add(n);
    }
    if (out.size && out.size < mine.size) skip.set(id, out);
  }
  return skip;
}
// The nodes to leave alone when switching (or reading) group g; undefined = none.
function skipOf(ctx, g) { return ctx ? ctx.get(g.id) : undefined; }
function setGroup(b, st, ctx, g, on) { b.setGroupSwitch(g.id, on, st.action, skipOf(ctx, g)); }

// Is a group "on" for this switch's action? (on = NOT muted, or NOT bypassed).
function isOn(node, g, ctx = nestCtx(node)) {
  const st = readState(node);
  const b = bridge();
  const state = b && typeof b.getGroupState === "function" ? b.getGroupState(g.id, skipOf(ctx, g)) : null;
  if (!state) return true;
  return st.action === "bypass" ? !state.bypassed : !state.muted;
}

// Flip a group, honoring the switching rule across the groups this switch owns.
function toggleGroup(node, g) {
  const b = bridge();
  if (!b || typeof b.setGroupSwitch !== "function") return;
  const st = readState(node);
  const ctx = nestCtx(node);
  const willOn = !isOn(node, g, ctx);
  if (st.restriction === "any") {
    setGroup(b, st, ctx, g, willOn);
  } else if (willOn) {
    // one / always → turning one on turns every other controlled group off.
    // The others go off FIRST and this one on LAST: in "follow" a group nested
    // inside this one holds some of its nodes, so it must come on with it
    // (rgthree does the same). In list order the nested group was switched off
    // after this one went on, and with the nested group listed first a click
    // left it off. Keep this order in "own" too: groups that partly overlap,
    // and a group made only of nested groups, still share nodes there.
    for (const o of visibleGroups(node)) if (o.id !== g.id) setGroup(b, st, ctx, o, false);
    setGroup(b, st, ctx, g, true);
  } else if (st.restriction === "always") {
    // Keep at least one on. In "follow" a group nested inside this one reads
    // "on" too but shares its nodes, so it goes off with it: if nothing else is
    // on after this one goes off, put the others that were on back on (this
    // one's own nodes stay off).
    const others = visibleGroups(node).filter((o) => o.id !== g.id && isOn(node, o, ctx));
    if (!others.length) return;
    setGroup(b, st, ctx, g, false);
    if (!others.some((o) => isOn(node, o, ctx))) for (const o of others) setGroup(b, st, ctx, o, true);
  } else {
    setGroup(b, st, ctx, g, false);
  }
  renderNode(node);
}

// ── All on / All off ───────────────────────────────────────────────────────
// Flip every group this switch OWNS (the rows it shows - so scope "pick" only
// touches the picked ones) in one click. Requested on Discord: a workflow whose
// layout can't put every group inside one parent group had no way to kill them
// all at once.
//
// The switching rule can make one of these impossible, and we must not silently
// produce a state the rule forbids:
//   any    - "any number on"        -> both make sense.
//   one    - "only one on at a time" -> All off is fine (zero is allowed by this
//            rule); All on would leave N on, so it is refused.
//   always - "always keep one on"   -> All off is refused (zero is exactly what
//            it forbids), and All on would leave N on, so that is refused too.
// A single group is a trivial case where both are always legal.
function canSetAll(node, on) {
  const b = bridge();
  if (!b || typeof b.setGroupSwitch !== "function") return false;
  const groups = visibleGroups(node);
  if (!groups.length) return false;
  if (groups.length <= 1) return true;
  const r = readState(node).restriction;
  return on ? r === "any" : r !== "always";
}

// Why a button is greyed out - shown as its tooltip, so the rule is discoverable
// instead of the button just looking broken.
function whyCannotSetAll(node, on) {
  const b = bridge();
  if (!b || typeof b.setGroupSwitch !== "function") return "Pixaroma groups are not available.";
  if (!visibleGroups(node).length) return "There are no groups to switch.";
  return on
    ? "The switching rule keeps only one group on at a time, so they cannot all be on. Change it under Switching in the settings."
    : "The switching rule always keeps one group on, so they cannot all be off. Change it under Switching in the settings.";
}

function setAllGroups(node, on) {
  if (!canSetAll(node, on)) return;
  const b = bridge();
  const st = readState(node);
  const ctx = nestCtx(node);
  for (const g of visibleGroups(node)) setGroup(b, st, ctx, g, on);
  renderNode(node);
}

// When the rule changes to one/always, normalize the current on-set once:
// the first group that is on stays on, switched on LAST like toggleGroup does,
// so a group nested inside it (which reads "on" too) is not left half off.
function enforceRestriction(node) {
  const st = readState(node);
  if (st.restriction === "any") return;
  const b = bridge();
  if (!b || typeof b.setGroupSwitch !== "function") return;
  const ctx = nestCtx(node);
  const groups = visibleGroups(node);
  const onGroups = groups.filter((g) => isOn(node, g, ctx));
  if (onGroups.length > 1) {
    for (let i = 1; i < onGroups.length; i++) setGroup(b, st, ctx, onGroups[i], false);
    setGroup(b, st, ctx, onGroups[0], true);
  } else if (st.restriction === "always" && onGroups.length === 0 && groups.length) setGroup(b, st, ctx, groups[0], true);
}

// ── node body render (just the switches) ───────────────────────────────────
function heightForRows(rows, hasBridge) {
  let h = ROOT_PAD + TOP_H;
  if (!hasBridge || rows === 0) h += HINT_H;
  else h += rows * ROW_H + Math.max(0, rows - 1) * ROW_GAP + LIST_PAD;
  return Math.max(MIN_BODY, h);
}

// ⚠️ THIS IS A PER-FRAME HOT PATH. It is what `node.computeSize` (Classic),
// `getMinHeight` and `computeLayoutSize` all return, and the renderer calls
// those while DRAWING - MEASURED at 2 calls per painted frame while the node is
// on screen, 0 when it is scrolled off or collapsed.
//
// It used to walk the groups on every one of those calls: `visibleGroups` ->
// `decoratedGroups` -> the bridge's `listGroups`, which builds an object for
// every Pixaroma AND native group, then another object each, then SORTS. At
// 60fps with 12 groups that is 120 walks and ~2900 allocations a second, for a
// number that changes only when a group is added or removed. Reported on
// Discord 2026-09-18 as "10% extra bus interface bandwidth and reduced
// generation speed, only while it is visible on screen; collapsing, removing or
// moving it off screen fixes it" - which is exactly the visible/off-screen
// split above.
//
// So it now answers from a count `renderNode` caches. That costs NOTHING in
// freshness: `refreshNodeSize` is only ever called FROM `renderNode`, so the
// node's height already moved at the 350ms poll's pace and no faster. The
// uncached walk stays as the first-call fallback, before any render has run.
function bodyHeight(node) {
  if (node && typeof node._pixGsRows === "number") {
    return heightForRows(node._pixGsRows, node._pixGsHasBridge !== false);
  }
  const b = bridge();
  const hasBridge = !!(b && typeof b.listGroups === "function");
  const rows = hasBridge ? visibleGroups(node).length : 0;
  if (node) { node._pixGsRows = rows; node._pixGsHasBridge = hasBridge; }
  return heightForRows(rows, hasBridge);
}
// The DOM widget's own minimum: the body minus where core starts it.
// ⚠️ Classic: core's _arrangeWidgets starts the widget 2px down (its `+ 2` on a
// dot-less node) and GROWS the node on EVERY draw when 2 + widget > node height.
// Asking for the whole body grew it 96 -> 98, onResize locked it back to 96, and
// the setSize queued the next frame: a resize loop at the frame rate while the
// node was on screen (found 2026-10-28 by the sweep for the Number Pick CPU
// report). Nodes 2.0 skips that grow, so it keeps the whole body.
const CLASSIC_START_Y = 2;
function widgetMinHeight(node) {
  return bodyHeight(node) - (isVueNodes() ? 0 : CLASSIC_START_Y);
}
// Snap the node to hug the body EXACTLY and SYNCHRONOUSLY (no rAF), in BOTH
// renderers. Classic: node.computeSize is overridden in setupNode to return the
// exact body height (the stock one reserves a phantom slot row + per-widget
// spacing, ~38px of dead space on this dot-less node). Nodes 2.0: the node
// auto-GROWS to content but never auto-SHRINKS, so removing groups left it tall
// with a gap above the footer — re-assert node.size = body + fixed chrome so it
// hugs on add AND remove. Never on the load path (dirty-on-load); the signature
// gate in renderNode means this only runs when the group set actually changes.
//
// A height the USER dragged is kept (Discord 2026-10-20: "doesn't remember the
// size of the node"; in Nodes 2.0 a taller drag stuck until the next switch flip
// re-ran this and snapped it back). It is stored in BODY pixels as
// `groupSwitchState.height` (0 / absent = hug the rows), so it means the same in
// both renderers. The node is never auto-sized below it: more groups still grow
// the node, fewer shrink it down to that height, not below.
function userBody(node) {
  const h = Number(readState(node).height);
  return h > 0 ? h : 0;
}
// Nodes 2.0: how much of node.size[1] is NOT the panel, MEASURED (UI#39 D:
// node.size[1] - root.offsetHeight; the panel fills its row). A constant broke
// when the frontend moved the category chip from a footer inside the node to
// above it: 52 became 18, so every switch flip snapped the node back 34px too
// tall, empty under the rows (Discord fredy27isback 2026-12-12, frontend 1.61.13).
// Read from the DRAWN node only (frame minus title minus panel, one layout
// pass), never from node.size: a fresh node with several rows is drawn taller
// than its stored size until the store catches up, and a reading against
// node.size there was 32px short. 0 = no reading (not mounted, collapsed,
// zoomed out). The chrome belongs to the frontend, not the node, so the last
// good reading serves every Group Switch on the page.
let vueChromeSeen = 0;
function measureVueChrome(node) {
  const root = node && node._pixGsRoot;
  if (!root || !root.isConnected || root.offsetWidth < 100) return 0;
  const frame = root.closest(".lg-node");
  if (!frame) return 0;
  const c = Math.round(frame.offsetHeight - VUE_FRAME_OVER_SIZE - root.offsetHeight);
  return c > 0 && c <= 120 ? c : 0;
}
function vueChrome(node) {
  const c = measureVueChrome(node);
  if (c) vueChromeSeen = c;
  return vueChromeSeen || VUE_CHROME;
}
function refreshNodeSize(node, tries = 0) {
  if (isGraphLoading()) return;
  try {
    if (typeof node.setSize !== "function") return;
    const vue = isVueNodes();
    if (vue && !vueChromeSeen && !measureVueChrome(node) && tries < 20 && node.graph) {
      // a fresh drop before its body is mounted: wait for a reading instead of
      // sizing with the fallback (the node grows to its content meanwhile)
      setTimeout(() => refreshNodeSize(node, tries + 1), 50);
      return;
    }
    const inner = Math.max(bodyHeight(node), userBody(node));
    const target = vue ? inner + vueChrome(node) : inner;
    if (Math.abs((node.size[1] || 0) - target) > 1) {
      // our own resize: noteUserHeight (via onResize) must not take it for a drag
      node._pixGsSizing = true;
      try { node.setSize([node.size[0], target]); } finally { node._pixGsSizing = false; }
    }
  } catch (_e) {}
}
// Called from onResize. In Classic that fires during a corner drag; in Nodes 2.0
// core's notifyLayoutChanges calls it after a Vue-side resize (the corner handle).
// Our own setSize is flagged above and the load path is skipped (no dirty-on-load).
// A height at or below the rows means "hug" again, so dragging it back clears it.
function noteUserHeight(node) {
  if (node._pixGsSizing || isGraphLoading() || !node.graph) return;
  const body = bodyHeight(node);
  const h = Math.round((node.size?.[1] || 0) - (isVueNodes() ? vueChrome(node) : 0));
  const want = h > body + 2 ? h : 0;
  if (userBody(node) !== want) {
    writeState(node, { height: want });
    notifyGraphChanged();   // the drag's own capture may run before this write (convention #31)
  }
}

function rowEl(node, g, ctx) {
  const on = isOn(node, g, ctx);
  // The "on" class drives the name brightness (bright = enabled, dim = off) so the
  // state reads clearly without relying on the toggle colour alone (user feedback).
  const row = el("div", "pix-gs-row" + (on ? " on" : ""));
  const dot = el("span", "pix-gs-dot"); dot.style.background = g.color || "#888";
  const name = el("span", "pix-gs-name"); name.textContent = g.title; name.title = g.label;
  row.appendChild(dot); row.appendChild(name);
  if (g.num) { const num = el("span", "pix-gs-num"); num.textContent = String(g.num); row.appendChild(num); }
  // Jump to the group on the canvas. BEFORE the switch on purpose: the switch keeps
  // the position people already aim at, and a mis-hit here only moves the view, while
  // a mis-hit on the switch would mute part of the workflow.
  // It is NOT dimmed on a switched-off row and is NOT disabled there: going to look at
  // a group you just muted is a normal thing to do, and a dimmed control would read as
  // disabled and be lying.
  const jump = el("span", "pix-gs-jump");
  jump.innerHTML = JUMP_SVG;
  jump.title = "Show this group on the canvas";
  jump.onpointerdown = (e) => e.stopPropagation();
  jump.onclick = (e) => {
    e.preventDefault(); e.stopPropagation();   // the whole row toggles; this must not
    const b = bridge();
    if (b && typeof b.revealGroup === "function") b.revealGroup(g.id);
  };
  row.appendChild(jump);
  const tog = el("span", "pix-gs-tog" + (on ? " on" : ""));
  tog.appendChild(el("span", "k"));
  tog.onpointerdown = (e) => e.stopPropagation();
  tog.onclick = (e) => { e.stopPropagation(); toggleGroup(node, g); };
  row.appendChild(tog);
  // Click ANYWHERE on the row toggles (not just the small switch) — a bigger target,
  // matches rgthree. The toggle's own onclick stopPropagation prevents a double fire.
  row.onpointerdown = (e) => e.stopPropagation(); // don't start a node drag from the row
  row.onclick = () => toggleGroup(node, g);
  return row;
}

function renderNode(node) {
  const root = node._pixGsRoot;
  if (!root) return;
  const st = readState(node);
  const b = bridge();
  const hasBridge = !!(b && typeof b.listGroups === "function");
  const groups = visibleGroups(node);
  // Feed bodyHeight's cache. Set BEFORE the signature early-return below, so the
  // count stays right even on a tick where nothing else changed - this is the
  // one place that already has the fresh number, and bodyHeight is called ~2x
  // per painted frame and must never walk the groups itself. See bodyHeight.
  node._pixGsRows = groups.length;
  node._pixGsHasBridge = hasBridge;
  // Skip a rebuild when nothing the body shows has changed — keeps the 350ms
  // sync poll from churning the DOM (flicker + lost hover) every tick.
  const ctx = nestCtx(node);
  const sig = JSON.stringify({
    a: st.action, sc: st.scope, so: st.sort, r: st.restriction, n: st.nested,
    has: hasBridge,
    g: groups.map((g) => [g.id, g.label, g.color, isOn(node, g, ctx) ? 1 : 0]),
  });
  if (root._pixGsSig === sig) return;
  root._pixGsSig = sig;
  root.innerHTML = "";

  const top = el("div", "pix-gs-top");
  const tag = el("div", "pix-gs-tag"); tag.textContent = st.action === "bypass" ? "Bypass" : "Mute";

  // All on / All off. Always PRESENT (greyed + explained when the switching rule
  // forbids them) rather than appearing and vanishing, so the strip never reflows
  // and the rule stays discoverable. TOP_H stays 32 - the buttons are the same
  // height as the gear, so bodyHeight() is unchanged.
  const bulk = el("div", "pix-gs-bulk");
  const mkBulk = (label, on) => {
    const ok = canSetAll(node, on);
    const btn = el("button", "pix-gs-bulkbtn" + (ok ? "" : " off"));
    btn.textContent = label;
    btn.title = ok
      ? (on ? "Turn every group in this list on." : "Turn every group in this list off.")
      : whyCannotSetAll(node, on);
    btn.disabled = !ok;
    btn.onpointerdown = (e) => e.stopPropagation();  // don't start a node drag
    btn.onclick = (e) => { e.stopPropagation(); setAllGroups(node, on); };
    return btn;
  };
  bulk.appendChild(mkBulk("All on", true));
  bulk.appendChild(mkBulk("All off", false));

  const gear = el("button", "pix-gs-gear"); gear.innerHTML = GEAR_SVG; gear.title = "Settings";
  gear.onpointerdown = (e) => e.stopPropagation();
  gear.onclick = (e) => { e.stopPropagation(); openPanel(node, e); };
  top.appendChild(tag); top.appendChild(bulk); top.appendChild(gear);
  root.appendChild(top);

  const list = el("div", "pix-gs-list");
  if (!hasBridge) {
    const h = el("div", "pix-gs-hint"); h.textContent = "Pixaroma groups are not available.";
    list.appendChild(h);
  } else if (!groups.length) {
    const all = decoratedGroups(node);
    const h = el("div", "pix-gs-hint");
    h.textContent = all.length ? "No groups picked. Open settings to choose." : "No Pixaroma groups yet. Add one on the canvas.";
    list.appendChild(h);
  } else {
    for (const g of groups) list.appendChild(rowEl(node, g, ctx));
  }
  root.appendChild(list);
  refreshNodeSize(node);
  // The settings panel is a DOM overlay, so changes made in it never reach the
  // LiteGraph canvas — without an explicit repaint the node frame stays on its
  // last-painted (stale) size until a key press or canvas mouse-move. Mark the
  // canvas dirty so the frame redraws to match the new body right away.
  try { node.setDirtyCanvas(true, true); } catch (_e) {}
}

// ── settings panel (floating, draggable) ───────────────────────────────────
let _panel = null, _panelNode = null;

function section(title) {
  const s = el("div", "pix-gs-sect");
  const h = el("div", "pix-gs-sh"); h.textContent = title; s.appendChild(h);
  return s;
}
function segmented(options, current, onPick) {
  const seg = el("div", "pix-gs-seg");
  for (const o of options) {
    const b = el("div", "pix-gs-sg" + (o.v === current ? " on" : ""));
    b.textContent = o.label;
    b.onclick = () => { if (o.v !== current) onPick(o.v); };
    seg.appendChild(b);
  }
  return seg;
}
function radio(label, on, onPick) {
  const r = el("label", "pix-gs-radio" + (on ? " on" : ""));
  const rc = el("span", "pix-gs-rc"); rc.appendChild(el("span", "ri"));
  const t = el("span"); t.textContent = label;
  r.appendChild(rc); r.appendChild(t);
  r.onclick = onPick;
  return r;
}

// The Sort chip. It orders the node's rows too, so it shows for All as well as
// Pick (it used to live in the Pick area only: "you cannot order by alphabet",
// YouTube 2026-10-31). `top` = the All layout, where it follows the hint.
function buildSortRow(node, body, top) {
  const st = readState(node);
  const sortRow = el("div", "pix-gs-sortrow" + (top ? " pix-gs-sortrow-top" : ""));
  const lab = el("span", "pix-gs-sortlab"); lab.textContent = "Sort";
  const chip = el("button", "pix-gs-sortchip");
  const SORTLBL = { position: "Position", name: "Name", color: "Color", manual: "Manual" };
  chip.textContent = SORTLBL[st.sort] || "Position";
  chip.title = "The order of the switches on the node. Click for the next one: Position, Name, Color or Manual (your own order).";
  chip.onclick = () => {
    const cycle = ["position", "name", "color", "manual"];
    const cur = readState(node);
    const patch = { sort: cycle[(cycle.indexOf(cur.sort) + 1) % cycle.length] };
    // The first time on Manual it starts from the order shown right now, so no
    // row jumps. A saved Manual order is kept when you cycle back to it.
    if (patch.sort === "manual" && !(Array.isArray(cur.order) && cur.order.length)) {
      patch.order = decoratedGroups(node).map((g) => g.id);
    }
    writeState(node, patch);
    renderNode(node); renderPanelBody(node, body);
  };
  sortRow.appendChild(lab); sortRow.appendChild(chip);
  return sortRow;
}

// ── Manual order (Sort = Manual; Discord, The Watcher 2026-11-19) ──────────
// Move the LISTED group at place `from` to place `to` (places among the rows the
// node shows: every group, or the picked ones). Only the listed groups' slots in
// the full order are refilled, so a group that is not picked keeps its place for
// when it is picked again; ids of groups not on this canvas are kept at the end.
// Returns true when the order changed.
function moveListed(node, from, to) {
  const listed = visibleGroups(node).map((g) => g.id);
  if (from === to || from < 0 || to < 0 || from >= listed.length || to >= listed.length) return false;
  const full = decoratedGroups(node).map((g) => g.id);   // already in Manual order
  const moved = listed.slice();
  const [id] = moved.splice(from, 1);
  moved.splice(to, 0, id);
  const listedSet = new Set(listed);
  let k = 0;
  const next = full.map((x) => (listedSet.has(x) ? moved[k++] : x));
  const live = new Set(full);
  const saved = readState(node).order;
  const rest = (Array.isArray(saved) ? saved : []).filter((x) => !live.has(x));
  writeState(node, { order: [...next, ...rest] });
  notifyGraphChanged();
  return true;
}

// Drag a row to a new place. Pointer events with capture + the buttons guard
// (convention #20); a press that never moves 4px is not a drag. The drop line
// sits in the list's own coordinates (offsetTop), so it scrolls with it.
function startOrderDrag(node, listEl, row, from, e, rerender) {
  if (e.button !== 0 || (e.target.closest && e.target.closest(".pix-gs-ordbtn"))) return;
  e.preventDefault();      // no text selection while dragging
  e.stopPropagation();
  const rows = [...listEl.querySelectorAll(".pix-gs-ord")];
  if (rows.length < 2) return;
  try { row.setPointerCapture(e.pointerId); } catch { /* not fatal */ }
  const startY = e.clientY;
  let to = from, dragging = false, done = false, mark = null;
  const slotAt = (y) => {
    let t = 0;
    for (const r of rows) { const b = r.getBoundingClientRect(); if (y > b.top + b.height / 2) t++; }
    return t;
  };
  const move = (ev) => {
    if (!row.isConnected || !(ev.buttons & 1)) return finish(false); // the release was missed
    if (!dragging && Math.abs(ev.clientY - startY) < 4) return;
    dragging = true;
    row.classList.add("drag");
    const lr = listEl.getBoundingClientRect();
    if (ev.clientY < lr.top + 16) listEl.scrollTop -= 8;
    else if (ev.clientY > lr.bottom - 16) listEl.scrollTop += 8;
    const t = slotAt(ev.clientY);
    to = t > from ? t - 1 : t;
    if (!mark) { mark = el("div", "pix-gs-ordmark"); listEl.appendChild(mark); }
    const last = rows[rows.length - 1];
    mark.style.top = (t < rows.length ? rows[t].offsetTop : last.offsetTop + last.offsetHeight) + "px";
    mark.style.display = to === from ? "none" : "";
  };
  const onUp = () => finish(true);
  const onCancel = () => finish(false);
  function finish(commit) {
    if (done) return;
    done = true;
    try { row.releasePointerCapture(e.pointerId); } catch { /* already gone */ }
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", onUp, true);
    window.removeEventListener("pointercancel", onCancel, true);
    row.removeEventListener("lostpointercapture", onCancel);
    row.classList.remove("drag");
    if (mark) mark.remove();
    // row.isConnected: Esc (or anything else) closed the panel mid-drag; the
    // release that follows must not move anything (pix-reviewer 2026-11-20).
    if (commit && dragging && row.isConnected && to !== from && moveListed(node, from, to)) { renderNode(node); rerender(); }
  }
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", onUp, true);
  window.addEventListener("pointercancel", onCancel, true);
  // Capture is lost right AFTER a normal pointerup (already finished by then), or
  // for some other reason mid-drag: then nothing moves.
  row.addEventListener("lostpointercapture", onCancel);
}

function orderRow(node, g, i, n, listEl, rerender) {
  const row = el("div", "pix-gs-ord");
  const grip = el("span", "pix-gs-grip"); grip.innerHTML = GRIP_SVG; grip.title = "Drag to move";
  const dot = el("span", "pix-gs-dot"); dot.style.background = g.color || "#888";
  const nm = el("span", "pix-gs-cnm"); nm.textContent = g.title; nm.title = g.label;
  row.appendChild(grip); row.appendChild(dot); row.appendChild(nm);
  if (g.num) { const num = el("span", "pix-gs-num"); num.textContent = String(g.num); row.appendChild(num); }
  const btn = (svg, label, cls, to) => {
    const b = el("button", "pix-gs-ordbtn " + cls);
    b.innerHTML = svg; b.title = label; b.setAttribute("aria-label", label);
    b.disabled = to < 0 || to >= n;
    b.onclick = (e) => {
      e.stopPropagation();
      if (!moveListed(node, i, to)) return;
      renderNode(node); rerender();
      // keep the keyboard on the row that moved (the list was rebuilt)
      const again = listEl.querySelectorAll(".pix-gs-ord")[to];
      const same = again && again.querySelector("." + cls);
      if (same && !same.disabled) same.focus();
    };
    return b;
  };
  row.appendChild(btn(UP_SVG, "Move up", "up", i - 1));
  row.appendChild(btn(DOWN_SVG, "Move down", "down", i + 1));
  row.addEventListener("pointerdown", (e) => startOrderDrag(node, listEl, row, i, e, rerender));
  return row;
}

function buildOrderList(node, body) {
  const wrap = el("div", "pix-gs-ordwrap");
  const listEl = el("div", "pix-gs-ordlist");
  const hint = el("div", "pix-gs-phint");
  wrap.appendChild(listEl); wrap.appendChild(hint);
  const renderList = () => {
    const keep = listEl.scrollTop;
    listEl.innerHTML = "";
    const groups = visibleGroups(node);
    if (!groups.length) {
      hint.textContent = readState(node).scope === "pick"
        ? "Pick groups above, then set their order here."
        : "No groups to put in order yet.";
      return;
    }
    hint.textContent = "Drag a group or use the arrows. This is the order of the switches on the node; new groups join at the end.";
    groups.forEach((g, i) => listEl.appendChild(orderRow(node, g, i, groups.length, listEl, afterMove)));
    listEl.scrollTop = keep;
  };
  // After a move: this list, and the Pick checklist above it (sorted by the same
  // Manual order), or its rows jump on the next tick or keystroke (pix-reviewer).
  const afterMove = () => {
    renderList();
    if (typeof body._pixGsPickRefresh === "function") body._pixGsPickRefresh();
  };
  // the Pick list calls this when a group is picked or unpicked
  body._pixGsOrderRefresh = renderList;
  renderList();
  return wrap;
}

function buildPickArea(node, body) {
  const wrap = el("div", "pix-gs-pickwrap");

  const search = el("div", "pix-gs-search");
  const sicon = el("span", "pix-gs-sicon"); sicon.innerHTML = SEARCH_SVG; search.appendChild(sicon);
  const inp = el("input"); inp.placeholder = "Search groups..."; inp.value = node._pixGsQuery || "";
  // ComfyUI's save / run go on (UI#44); everything else stays in the search box
  inp.addEventListener("keydown", (e) => { if (passComfyShortcut(e, inp)) return; e.stopPropagation(); });
  search.appendChild(inp);
  wrap.appendChild(search);

  wrap.appendChild(buildSortRow(node, body));

  const listEl = el("div", "pix-gs-picklist");
  wrap.appendChild(listEl);
  const renderList = () => {
    listEl.innerHTML = "";
    const q = (node._pixGsQuery || "").toLowerCase();
    const all = decoratedGroups(node);
    const picked = new Set(readState(node).picked || []);
    const shown = all.filter((g) => !q || g.label.toLowerCase().indexOf(q) >= 0);
    if (!shown.length) {
      const h = el("div", "pix-gs-phint"); h.textContent = all.length ? "No groups match." : "No Pixaroma groups yet.";
      listEl.appendChild(h); return;
    }
    for (const g of shown) {
      const ck = el("label", "pix-gs-ck");
      const box = el("span", "pix-gs-cbx" + (picked.has(g.id) ? " tk" : ""));
      if (picked.has(g.id)) box.textContent = "✓";
      const nm = el("span", "pix-gs-cnm"); nm.textContent = g.title; nm.title = g.label;
      ck.appendChild(box); ck.appendChild(nm);
      if (g.num) { const num = el("span", "pix-gs-num"); num.textContent = String(g.num); ck.appendChild(num); }
      const loc = el("span", "pix-gs-loc"); loc.innerHTML = JUMP_SVG; loc.title = "Show on canvas";
      loc.onclick = (e) => { e.preventDefault(); e.stopPropagation(); const b = bridge(); if (b && typeof b.revealGroup === "function") b.revealGroup(g.id); };
      ck.appendChild(loc);
      const dot = el("span", "pix-gs-dot"); dot.style.background = g.color || "#888";
      ck.appendChild(dot);
      ck.onclick = (e) => {
        if (e.target === loc || loc.contains(e.target)) return;
        const set = new Set(readState(node).picked || []);
        if (set.has(g.id)) set.delete(g.id); else set.add(g.id);
        writeState(node, { picked: [...set] });
        renderNode(node); renderList();
        if (typeof body._pixGsOrderRefresh === "function") body._pixGsOrderRefresh();
      };
      listEl.appendChild(ck);
    }
  };
  inp.addEventListener("input", () => { node._pixGsQuery = inp.value; renderList(); });
  renderList();
  // the Manual order list calls this after a move; keeps the checklist's scroll
  body._pixGsPickRefresh = () => { const keep = listEl.scrollTop; renderList(); listEl.scrollTop = keep; };
  return wrap;
}

function renderPanelBody(node, body) {
  body.innerHTML = "";
  body._pixGsOrderRefresh = null;
  body._pixGsPickRefresh = null;
  const st = readState(node);

  const aSec = section("Action");
  aSec.appendChild(segmented(
    [{ v: "mute", label: "Mute" }, { v: "bypass", label: "Bypass" }],
    st.action,
    (v) => { writeState(node, { action: v }); enforceRestriction(node); renderNode(node); renderPanelBody(node, body); }
  ));
  body.appendChild(aSec);

  const gSec = section("Groups in this switch");
  gSec.appendChild(segmented(
    [{ v: "all", label: "All" }, { v: "pick", label: "Pick" }],
    st.scope,
    (v) => { writeState(node, { scope: v }); enforceRestriction(node); renderNode(node); renderPanelBody(node, body); }
  ));
  if (st.scope === "pick") {
    gSec.appendChild(buildPickArea(node, body));
  } else {
    const hint = el("div", "pix-gs-phint"); hint.textContent = "Every Pixaroma group. New groups join automatically.";
    gSec.appendChild(hint);
    gSec.appendChild(buildSortRow(node, body, true));
  }
  if (st.sort === "manual") gSec.appendChild(buildOrderList(node, body));
  body.appendChild(gSec);

  // A group drawn inside another one: switched with it (default) or left alone.
  // A click on the choice already made does nothing (an old workflow has no key
  // and must not get one written). Going to "own" re-applies the rule like
  // Action / Scope do (#8): in "follow" an outer and an inner group both read on,
  // which "own" turns into two groups on. Going back to "follow" does NOT: a
  // group on in "own" is on in "follow" too, so the rule still holds, and
  // re-applying it switched an outer group's own nodes back on under "one".
  const nSec = section("Groups inside a group");
  for (const o of [
    { v: "follow", label: "Switch with the outer group" },
    { v: "own", label: "Keep their own on and off" },
  ]) {
    nSec.appendChild(radio(o.label, st.nested === o.v, () => {
      if (readState(node).nested === o.v) return;
      writeState(node, { nested: o.v });
      if (o.v === "own") enforceRestriction(node);
      renderNode(node); renderPanelBody(node, body);
    }));
  }
  const nHint = el("div", "pix-gs-phint");
  nHint.textContent = st.nested === "own"
    ? "Each group switches only its own nodes. A group inside it stays as it is until you switch it."
    : "Turning a group on or off also switches every group drawn inside it.";
  nSec.appendChild(nHint);
  body.appendChild(nSec);

  const sSec = section("Switching");
  const rules = [
    { v: "any", label: "Any number on" },
    { v: "one", label: "Only one on at a time" },
    { v: "always", label: "Always keep one on" },
  ];
  for (const r of rules) {
    sSec.appendChild(radio(r.label, st.restriction === r.v, () => {
      writeState(node, { restriction: r.v });
      enforceRestriction(node);
      renderNode(node); renderPanelBody(node, body);
    }));
  }
  // Inside the section, not a bare sibling of it: .pix-gs-pbody has no padding
  // of its own (the sections carry it), so a sibling would sit flush against
  // the panel's edges.
  sSec.appendChild(createAccentSection(node, {
    onChange: () => { applyAccent(_panel, node); renderNode(node); },
  }));

  body.appendChild(sSec);

  // Keep the (possibly taller) panel fully on-screen after a structural change.
  requestAnimationFrame(reclampPanel);
}

function positionPanel(panel, ev) {
  const pad = 10, w = panel.offsetWidth, h = panel.offsetHeight;
  let x = (ev && ev.clientX != null ? ev.clientX + 14 : window.innerWidth / 2 - w / 2);
  let y = (ev && ev.clientY != null ? ev.clientY - 8 : 90);
  x = Math.max(pad, Math.min(x, window.innerWidth - w - pad));
  y = Math.max(pad, Math.min(y, window.innerHeight - h - pad));
  panel.style.left = x + "px";
  panel.style.top = y + "px";
}
// Re-clamp the panel's TOP after its body grows (switching to Pick adds the
// search + list) so the bottom never runs off-screen — no more dragging it up.
// Taller than the viewport: pin to the top and let the body scroll.
function reclampPanel() {
  if (!_panel) return;
  const pad = 10;
  const h = _panel.offsetHeight;
  let top = parseFloat(_panel.style.top) || pad;
  if (top + h > window.innerHeight - pad) top = window.innerHeight - h - pad;
  if (top < pad) top = pad;
  _panel.style.top = top + "px";
}
function makeDraggable(panel, handle) {
  handle.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".pix-gs-px")) return;
    e.preventDefault();
    const r = panel.getBoundingClientRect();
    const ox = e.clientX - r.left, oy = e.clientY - r.top;
    // Both defences against a LOST pointerup (convention #20, the same pair as
    // js/shared/node_panel.mjs): when the release never arrives (pointer left
    // the window, capture taken) the panel followed the cursor until a click.
    try { handle.setPointerCapture(e.pointerId); } catch { /* not fatal */ }
    let done = false;
    const move = (ev) => {
      if (!panel.isConnected) return up();
      if (!(ev.buttons & 1)) return up(); // we missed the release
      panel.style.left = Math.max(0, Math.min(window.innerWidth - panel.offsetWidth, ev.clientX - ox)) + "px";
      panel.style.top = Math.max(0, Math.min(window.innerHeight - panel.offsetHeight, ev.clientY - oy)) + "px";
    };
    const up = () => {
      if (done) return; // idempotent: the guard above can call this too
      done = true;
      try { handle.releasePointerCapture(e.pointerId); } catch { /* already gone */ }
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
      handle.removeEventListener("lostpointercapture", up);
    };
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    handle.addEventListener("lostpointercapture", up);
  });
}
function outsideClose(e) {
  if (!_panel) return;
  if (_panel.contains(e.target)) return;
  if (e.target.closest && e.target.closest(".pix-gs-gear")) return; // gear toggles its own panel
  if (e.target.closest && e.target.closest(".pix-cp-popup, .pix-cp-modal-backdrop")) return; // the colour picker
  closePanel();
}
function escClose(e) { if (e.key === "Escape" && _panel) { e.stopPropagation(); closePanel(); } }
function closePanel() {
  if (_panel) { try { _panel.remove(); } catch (_e) {} }
  _panel = null; _panelNode = null;
  document.removeEventListener("pointerdown", outsideClose, true);
  document.removeEventListener("keydown", escClose, true);
}
function openPanel(node, ev) {
  closePanel();
  injectCSS();
  const panel = el("div", "pix-gs-panel");
  _panel = panel; _panelNode = node;
  applyAccent(panel, node);   // the panel's own toggles/chips follow the accent
  const head = el("div", "pix-gs-phead");
  const ttl = el("span"); ttl.textContent = "Group Switch settings";
  const x = el("button", "pix-gs-px"); x.textContent = "✕"; x.onclick = closePanel;
  head.appendChild(ttl); head.appendChild(x);
  panel.appendChild(head);
  makeDraggable(panel, head);
  const body = el("div", "pix-gs-pbody");
  panel.appendChild(body);
  renderPanelBody(node, body);
  document.body.appendChild(panel);
  positionPanel(panel, ev);
  // offsetHeight can be 0 before the first layout flush, so re-clamp once the
  // panel has a real height (otherwise a tall panel can open off the bottom edge).
  requestAnimationFrame(reclampPanel);
  setTimeout(() => {
    document.addEventListener("pointerdown", outsideClose, true);
    document.addEventListener("keydown", escClose, true);
  }, 0);
}

// ── CSS (no backticks inside this template literal — convention) ───────────
let _cssDone = false;
function injectCSS() {
  if (_cssDone || document.getElementById("pix-gs-css")) { _cssDone = true; return; }
  _cssDone = true;
  const s = document.createElement("style");
  s.id = "pix-gs-css";
  s.textContent = [
    ".pix-gs-root{font-family:'Segoe UI',system-ui,sans-serif;display:flex;flex-direction:column;padding:2px 0;box-sizing:border-box;}",
    ".pix-gs-top{display:flex;align-items:center;gap:6px;padding:4px 8px 6px;}",
    // min-width:0 + ellipsis so a hand-narrowed node clips the TAG rather than
    // pushing the buttons out of the node frame.
    ".pix-gs-tag{font-size:11px;padding:2px 8px;border-radius:5px;background:color-mix(in srgb, var(--pix-acc,#f66744) 18%, transparent);color:#f99877;flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
    // The All on / All off pair carries the margin-left:auto (it used to be on the
    // gear), so the whole control cluster sits together on the right. The default
    // node (250) fits the strip comfortably; MIN_W stays 120, so a hand-narrowed
    // node degrades by ellipsis (tag first, then the labels) instead of pushing
    // anything outside the node frame. Raising MIN_W instead would re-widen a node
    // someone had deliberately narrowed, and could dirty their saved workflow.
    ".pix-gs-bulk{margin-left:auto;display:flex;align-items:center;gap:4px;flex:0 1 auto;min-width:0;}",
    // Adaptive surface (white overlay, never opaque dark) so it reads correctly on
    // any node colour - Pixaroma node UI convention #1. Height 22 = the gear's, so
    // the strip stays TOP_H (32) tall and bodyHeight() is unaffected.
    ".pix-gs-bulkbtn{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;height:22px;box-sizing:border-box;padding:0 7px;font:11px 'Segoe UI',system-ui,sans-serif;border-radius:5px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.05);color:rgba(255,255,255,0.72);cursor:pointer;white-space:nowrap;}",
    ".pix-gs-bulkbtn:hover{border-color:var(--pix-acc,#f66744);background:var(--pix-acc,#f66744);color:#fff;}",
    // Greyed, not hidden - the tooltip says WHY (the switching rule forbids it).
    ".pix-gs-bulkbtn.off,.pix-gs-bulkbtn.off:hover{opacity:0.35;cursor:default;border-color:rgba(255,255,255,0.14);background:rgba(255,255,255,0.05);color:rgba(255,255,255,0.72);}",
    ".pix-gs-gear{display:flex;align-items:center;justify-content:center;width:22px;height:22px;border:0;background:transparent;color:rgba(255,255,255,0.5);cursor:pointer;border-radius:5px;padding:0;flex:0 0 auto;}",
    ".pix-gs-gear:hover{color:var(--pix-acc,#f66744);background:rgba(255,255,255,0.06);}",
    ".pix-gs-list{display:flex;flex-direction:column;gap:1px;padding:0 5px 4px;}",
    ".pix-gs-row{display:flex;align-items:center;gap:9px;padding:6px 7px;border-radius:6px;cursor:pointer;}",
    ".pix-gs-row:hover{background:rgba(255,255,255,0.04);}",
    ".pix-gs-dot{width:9px;height:9px;border-radius:50%;flex:none;}",
    ".pix-gs-name{flex:1;font-size:13px;color:#8a8a8a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}",
    ".pix-gs-row.on .pix-gs-name{color:#fff;}",
    ".pix-gs-num{font-size:10.5px;color:rgba(255,255,255,0.5);background:rgba(255,255,255,0.08);border-radius:4px;padding:1px 5px;flex:none;}",
    ".pix-gs-tog{width:34px;height:18px;border-radius:9px;background:rgba(255,255,255,0.16);position:relative;cursor:pointer;flex:none;transition:background .15s;}",
    ".pix-gs-tog .k{position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#c8c8c8;transition:left .15s,background .15s;}",
    ".pix-gs-tog.on{background:var(--pix-acc,#f66744);}",
    ".pix-gs-tog.on .k{left:18px;background:#fff;}",
    ".pix-gs-hint{font-size:11.5px;color:rgba(255,255,255,0.42);padding:10px 16px;line-height:1.5;text-align:center;}",
    ".pix-gs-panel{position:fixed;z-index:10010;width:320px;max-width:94vw;background:#232325;border:1px solid rgba(255,255,255,0.14);border-radius:11px;box-shadow:0 10px 34px rgba(0,0,0,0.5);font-family:'Segoe UI',system-ui,sans-serif;overflow:hidden;}",
    ".pix-gs-phead{display:flex;align-items:center;justify-content:space-between;padding:11px 13px;border-bottom:1px solid rgba(255,255,255,0.08);color:#fff;font-size:13px;font-weight:500;cursor:move;}",
    ".pix-gs-px{border:0;background:transparent;color:rgba(255,255,255,0.5);font-size:13px;cursor:pointer;padding:2px 7px;border-radius:5px;}",
    ".pix-gs-px:hover{color:#fff;background:rgba(255,255,255,0.08);}",
    // The panel may use the whole window height (10px margins + the 44px head, as
    // measured, + 2px border = 66), so the Manual order list does not push the
    // settings below it out of sight (it did at 70vh, 2026-11-20). A thin visible
    // scrollbar shows when a short window still needs one.
    ".pix-gs-pbody{max-height:calc(100vh - 66px);overflow-y:auto;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,0.28) transparent;}",
    ".pix-gs-sect{padding:12px 13px;border-bottom:1px solid rgba(255,255,255,0.06);}",
    ".pix-gs-sect:last-child{border-bottom:0;}",
    ".pix-gs-sh{font-size:11px;color:rgba(255,255,255,0.42);margin-bottom:8px;}",
    ".pix-gs-seg{display:flex;background:rgba(0,0,0,0.3);border-radius:7px;padding:2px;}",
    ".pix-gs-sg{flex:1;text-align:center;color:rgba(255,255,255,0.66);font-size:12px;padding:6px 0;border-radius:5px;cursor:pointer;user-select:none;}",
    ".pix-gs-sg.on{background:var(--pix-acc,#f66744);color:#fff;}",
    ".pix-gs-phint{font-size:11.5px;color:rgba(255,255,255,0.42);margin-top:8px;line-height:1.5;}",
    ".pix-gs-search{display:flex;align-items:center;gap:7px;background:#1c1c1e;border:1px solid rgba(255,255,255,0.1);border-radius:6px;padding:7px 9px;margin:9px 0 8px;}",
    ".pix-gs-sicon{color:rgba(255,255,255,0.35);display:flex;}",
    ".pix-gs-search input{flex:1;background:transparent;border:0;outline:0;color:#e6e6e6;font-size:12.5px;font-family:inherit;min-width:0;padding:0;}",
    ".pix-gs-search input::placeholder{color:rgba(255,255,255,0.32);}",
    ".pix-gs-sortrow{display:flex;align-items:center;justify-content:space-between;margin-bottom:7px;}",
    ".pix-gs-sortrow.pix-gs-sortrow-top{margin:9px 0 0;}",
    ".pix-gs-sortlab{font-size:11px;color:rgba(255,255,255,0.4);}",
    ".pix-gs-sortchip{display:flex;align-items:center;gap:6px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.14);color:#dcdcdc;font-size:11.5px;padding:4px 10px;border-radius:6px;cursor:pointer;}",
    ".pix-gs-sortchip:hover{border-color:var(--pix-acc,#f66744);}",
    ".pix-gs-picklist{max-height:168px;overflow-y:auto;display:flex;flex-direction:column;gap:1px;}",
    ".pix-gs-ck{display:flex;align-items:center;gap:9px;padding:6px 4px;font-size:12.5px;color:#d3d3d3;cursor:pointer;border-radius:5px;}",
    ".pix-gs-ck:hover{background:rgba(255,255,255,0.04);}",
    ".pix-gs-cbx{width:14px;height:14px;border-radius:4px;border:1px solid rgba(255,255,255,0.3);flex:none;display:flex;align-items:center;justify-content:center;font-size:10px;color:#fff;}",
    ".pix-gs-cbx.tk{background:var(--pix-acc,#f66744);border-color:var(--pix-acc,#f66744);}",
    ".pix-gs-cnm{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}",
    ".pix-gs-jump{color:#9a9a9a;cursor:pointer;display:flex;align-items:center;flex:none;transition:color .12s;}",
    // deliberately NOT dimmed by .pix-gs-row.off - see rowEl
    ".pix-gs-jump:hover{color:var(--pix-acc,#f66744);}",
    ".pix-gs-loc{color:rgba(255,255,255,0);cursor:pointer;display:flex;transition:color .12s;}",
    ".pix-gs-ck:hover .pix-gs-loc{color:rgba(255,255,255,0.4);}",
    ".pix-gs-loc:hover{color:var(--pix-acc,#f66744);}",
    // Manual order list. Rows drag anywhere but the arrow buttons (24px targets,
    // the click alternative to the drag). position:relative = the drop line's
    // and the rows' offsetTop frame.
    ".pix-gs-ordwrap{margin-top:9px;}",
    ".pix-gs-ordlist{position:relative;max-height:216px;overflow-y:auto;display:flex;flex-direction:column;gap:1px;}",
    ".pix-gs-ord{display:flex;align-items:center;gap:8px;padding:3px 2px 3px 4px;font-size:12.5px;color:#d3d3d3;border-radius:5px;cursor:grab;user-select:none;touch-action:none;flex-shrink:0;}",
    ".pix-gs-ord:hover{background:rgba(255,255,255,0.04);}",
    ".pix-gs-ord.drag{background:rgba(255,255,255,0.09);cursor:grabbing;}",
    ".pix-gs-grip{color:rgba(255,255,255,0.3);display:flex;flex:none;}",
    ".pix-gs-ord:hover .pix-gs-grip,.pix-gs-ord.drag .pix-gs-grip{color:rgba(255,255,255,0.65);}",
    ".pix-gs-ordbtn{width:24px;height:24px;display:flex;align-items:center;justify-content:center;border:1px solid transparent;background:transparent;color:#aaa;border-radius:4px;cursor:pointer;padding:0;flex:none;}",
    ".pix-gs-ordbtn:hover{border-color:var(--pix-acc,#f66744);color:#ddd;}",
    ".pix-gs-ordbtn:focus-visible{outline:2px solid var(--pix-acc,#f66744);outline-offset:-2px;}",
    ".pix-gs-ordbtn:disabled,.pix-gs-ordbtn:disabled:hover{opacity:0.25;cursor:default;border-color:transparent;color:#aaa;}",
    ".pix-gs-ordmark{position:absolute;left:2px;right:2px;height:2px;margin-top:-1.5px;border-radius:1px;background:var(--pix-acc,#f66744);pointer-events:none;}",
    ".pix-gs-radio{display:flex;align-items:center;gap:9px;padding:6px 2px;font-size:12.5px;color:#d5d5d5;cursor:pointer;user-select:none;}",
    ".pix-gs-rc{width:15px;height:15px;border-radius:50%;border:1px solid rgba(255,255,255,0.32);flex:none;display:flex;align-items:center;justify-content:center;}",
    ".pix-gs-rc .ri{width:7px;height:7px;border-radius:50%;background:var(--pix-acc,#f66744);display:none;}",
    ".pix-gs-radio.on .pix-gs-rc{border-color:var(--pix-acc,#f66744);}",
    ".pix-gs-radio.on .pix-gs-rc .ri{display:block;}",
  ].join("\n");
  (document.head || document.documentElement).appendChild(s);
}

// ── live sync: re-render every Group Switch from the live group state ──────
let _pollStarted = false;
function startPoll() {
  if (_pollStarted) return;
  _pollStarted = true;
  setInterval(() => {
    try {
      const nodes = (app.graph && (app.graph._nodes || app.graph.nodes)) || [];
      for (const n of nodes) {
        if ((n.comfyClass === NODE_NAME || n.type === NODE_NAME) && n._pixGsRoot) renderNode(n);
      }
    } catch (_e) {}
  }, 350);
}

// ── node lifecycle ─────────────────────────────────────────────────────────
function setupNode(node) {
  injectCSS();
  const root = el("div", "pix-gs-root");
  installCanvasZoomPassthrough(root);
  installNodeAccent(node, root);   // the switches follow this node's accent colour
  const widget = node.addDOMWidget("group_switch_ui", "pixaroma_group_switch", root, {
    getValue: () => readState(node),
    setValue: () => {},
    getMinHeight: () => widgetMinHeight(node),
    margin: 2,
    serialize: false, // state lives on node.properties
  });
  applyAdaptiveCanvasOnly(widget);
  widget.computeLayoutSize = () => ({ minHeight: widgetMinHeight(node), minWidth: 1 });
  node._pixGsRoot = root;
  node._pixGsFloorOff = installResizeFloor(root, () => bodyHeight(node));
  // Classic: hug the body. The stock node.computeSize reserves a phantom slot
  // row (a = max(inputs, outputs, 1) * NODE_SLOT_HEIGHT) plus per-widget spacing,
  // which left ~38px of dead space under the switches on this dot-less node.
  // Return the exact body height so the frame matches the switches. The DOM
  // widget is positioned at y=2 (NOT after a phantom row), so dropping the row
  // from sizing never pushes content out of the frame. Vue uses computeLayoutSize.
  // WIDTH = MIN_W (NOT this.size[0]): computeSize()[0] is the corner-drag MINIMUM,
  // so returning the current width pinned the floor at the current width => the
  // node could only GROW, never shrink (issue #10). MIN_W lets it shrink; the live
  // width stays node.size[0] (computeSize is only the floor, not the actual size).
  if (!isVueNodes()) {
    node.computeSize = function () { return [MIN_W, bodyHeight(this)]; };
  }
  if (Array.isArray(node.size)) { if (node.size[0] < NODE_W) node.size[0] = NODE_W; }
  else node.size = [NODE_W, 120];
  // nodeCreated fires BEFORE configure() restores node.properties (Vue Compat #8) —
  // defer the first render so a saved switch shows its restored state, not defaults.
  queueMicrotask(() => renderNode(node));
  startPoll();
}

const HELP = {
  title: "Group Switch Pixaroma",
  tagline: "On/off switches for your Pixaroma Groups, in one small panel.",
  sections: [
    { heading: "What it does", body: "Each switch turns a whole Pixaroma Group on or off by muting or bypassing every node inside it. Flip a switch and that section of your workflow stops running, without unplugging a single wire." },
    { heading: "The switches", body: "The node body is just the switches. Click anywhere on a row to flip that group on or off - not only the small switch. An enabled row shows bright white text; a switched-off row is dimmed, so you can read the state at a glance. A small tag in the corner shows whether this one mutes or bypasses, and the colored dot and name (plus a number when two groups share a name) tell the groups apart.\n\nDrag the corner to make the node wider or taller: it keeps that size when you flip switches, change tabs or reopen the workflow, and still grows by itself when more groups need room. Drag it back up to the switches to make it fit them again." },
    { heading: "Finding a group on the canvas", body: "Each row has a small arrow next to its switch. Click it and the canvas jumps to that group, which saves hunting for it in a big workflow. It works whether the group is switched on or off, so you can turn a section off and then go and look at it. Clicking the arrow only moves the view; it never flips the switch." },
    { heading: "All on / All off", body: "The two buttons at the top flip every group in the list at once, so you can kill a whole set of sections (or bring them all back) in one click instead of clicking each switch. They only touch the groups this switch lists, so if you set it to a hand-picked set, the rest are left alone.\n\nIf you have chosen a switching rule that only allows one group on at a time, turning them all on is impossible, so that button is greyed out - and hovering it tells you why. The same goes for All off when the rule always keeps one group on." },
    { heading: "Settings (the gear, or right-click)", defs: [
      ["Action", "Make this switch a Mute or a Bypass. New switches default to Bypass. For both at once, drop two switches."],
      ["Groups", "Control all groups, or Pick a hand-picked set. Sort sets the order of the switches on the node: by canvas position, name, color, or Manual. With Pick you can also search, and the locate icon flashes a group on the canvas."],
      ["Manual order", "Set Sort to Manual and a list of the groups shows under it. Drag a group up or down, or use its arrows, to put related switches next to each other on the node. Manual starts from the order you had, a group you add later joins at the end, and the order is saved with the workflow. Switching to another sort and back to Manual brings your order back."],
      ["Groups inside a group", "For a group drawn inside another one. Switch with the outer group (the default): turning the outer group on or off does the same to the groups inside it, since their nodes are part of it too. Keep their own on and off: each group switches only its own nodes, so a group inside keeps its state until you switch it. A group made only of other groups still switches everything in it."],
      ["Switching", "Any number on, only one on at a time, or always keep one on."],
    ]},
    { heading: "Stays in sync", body: "Switches read and set the live group state, so this node, a second copy, and the group's own header Mute/Bypass button always agree. One exception: a switch set to \"Keep their own on and off\" reads only each group's own nodes, so an outer group can show off there and on in a switch set to \"Switch with the outer group\"." },
  ],
};

app.registerExtension({
  name: "Pixaroma.GroupSwitch",

  getNodeMenuItems(node) {
    if (!node || node.comfyClass !== NODE_NAME) return [];
    return [null, { content: "⚙ Group Switch settings", callback: () => openPanel(node, null) }];
  },

  beforeRegisterNodeDef(nodeType, nodeData) {
    if (nodeData.name !== NODE_NAME) return;
    if (nodeType.prototype._pixGsPatched) return; // hot-reload: don't double-wrap
    nodeType.prototype._pixGsPatched = true;
    // Nodes 2.0: opening a workflow (and every Ctrl+Z) grows each node to core's
    // computeSize, which counts a phantom slot row this dot-less node does not
    // have (and, while loading, a group count from before the groups exist). A
    // node saved tight came back 44 px taller, empty under its rows (Discord
    // fredy27isback 2026-12-12, after #17 made the saved size tight). Never more
    // than the node's own size there; the frame still fits its content.
    capComputeSizeInNodes2(nodeType);

    const _origConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function (info) {
      const r = _origConfigure ? _origConfigure.apply(this, arguments) : undefined;
      if (this._pixGsRoot) { this._pixGsRoot._pixGsSig = null; renderNode(this); }
      // While a workflow loads, this runs BEFORE the graph's groups exist, so the
      // count just cached is 0 = the taller "no groups" hint. Core then asks
      // computeSize (Classic: bodyHeight) to size the node on open / Ctrl+Z, and a
      // 1-row node saved at 72 reopened at 96. Drop it: bodyHeight counts the real
      // groups when core asks (they exist by then) and caches that instead.
      if (isGraphLoading()) this._pixGsRows = undefined;
      return r;
    };

    const _origRemoved = nodeType.prototype.onRemoved;
    nodeType.prototype.onRemoved = function () {
      try { if (this._pixGsFloorOff) this._pixGsFloorOff(); } catch (_e) {}
      this._pixGsFloorOff = null;
      if (_panelNode === this) closePanel();
      if (_origRemoved) return _origRemoved.apply(this, arguments);
    };
    // Classic: width floored at MIN_W. Height: during a real corner drag
    // (resizing_node) only floored at the rows, so a taller drag is kept (since
    // 2026-10-20, see refreshNodeSize); any other resize is LOCKED, as it always
    // was, to the rows or the stored user height, so core's own small size
    // nudges never change the node. (The 96 -> 98 one was core's per-frame
    // widget grow, gone since widgetMinHeight.)
    // Both renderers: remember a height the user dragged. Vue's own floor is
    // computeLayoutSize / installResizeFloor.
    const _origResize = nodeType.prototype.onResize;
    nodeType.prototype.onResize = function (size) {
      if (!isVueNodes()) {
        if (this.size[0] < MIN_W) this.size[0] = MIN_W;
        const body = bodyHeight(this);
        if (app.canvas?.resizing_node === this) {
          if (this.size[1] < body) this.size[1] = body;
        } else {
          this.size[1] = Math.max(body, userBody(this));
        }
      }
      noteUserHeight(this);
      if (_origResize) return _origResize.apply(this, arguments);
    };
  },

  nodeCreated(node) {
    if (node.comfyClass !== NODE_NAME) return;
    setupNode(node);
  },
});

registerNodeHelp(NODE_NAME, HELP);

// The gear button in the node selection toolbar opens the same panel the
// right-click entry does. ownMenuItem: this node already adds its own line.
registerNodeSettings(NODE_NAME, {
  title: "Group Switch",
  ownMenuItem: true,
  open: (node) => openPanel(node, null),
});
