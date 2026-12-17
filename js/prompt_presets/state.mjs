// Prompt Presets: what one node keeps (node.properties.pixPresets, VC#9 / VC#11) and what a Run sends.
//
// SNAPSHOT: picking a preset copies its texts into the node (`snap`), and Run: This one uses the copy. So a
// saved workflow makes the same prompt years later even after we improve that preset; the face then shows
// "updated, use the new one" (the user's answer to open question 2, DESIGN.md 11).
// ONE Subject box for every category (improvement 3): `fields` holds only what the user typed, keyed by
// the {word}; a word never typed shows the preset's or the category's default.
import { templateFor, fieldDefsFor, findPreset, presetsOf, MAX_RUN, catLabel, ALL } from "./store.mjs";
import { buildText, templateKeys } from "./build.mjs";

export const PROP = "pixPresets";
const MODES = ["t2i", "edit"];
const RUNS = ["one", "random", "all"];

export function defaultState() {
  return { v: 1, cat: "painting", id: "watercolor", mode: "t2i", run: "one", fields: {}, snap: null };
}

// A HEALED COPY; never writes (the load path writes no serialized state, VC#18).
export function readState(node) {
  let raw = node?.properties?.[PROP];
  if (typeof raw === "string") { try { raw = JSON.parse(raw); } catch (_e) { raw = null; } }
  const d = defaultState();
  if (!raw || typeof raw !== "object") return d;
  const st = JSON.parse(JSON.stringify(raw));   // node.properties is a Vue proxy (VC#31): copy in the page
  let cat = typeof st.cat === "string" ? st.cat : d.cat;
  // a category that is gone (renamed, split, deleted): the one its preset lives in now, so the arrows and Random work
  const home = catLabel(cat) ? null : findPreset(st.id)?.cat;
  if (home) cat = home;
  const run = RUNS.includes(st.run) ? st.run : "one";
  return {
    v: 1,
    cat,
    id: typeof st.id === "string" ? st.id : d.id,
    mode: MODES.includes(st.mode) ? st.mode : "t2i",
    // All presets x All = every preset in one Run: the face greys All out there, so no state may ask for it
    run: run === "all" && cat === ALL ? "one" : run,
    fields: st.fields && typeof st.fields === "object" ? Object.fromEntries(
      Object.entries(st.fields).filter(([k, v]) => /^[a-z0-9_]{1,40}$/.test(k) && typeof v === "string")) : {},
    snap: validSnap(st.snap) ? st.snap : null,
  };
}

export function writeState(node, st) {
  if (!node.properties) node.properties = {};
  node.properties[PROP] = JSON.parse(JSON.stringify(st));
}

function validSnap(s) {
  return s && typeof s === "object" && typeof s.id === "string" && s.tpl && typeof s.tpl === "object";
}

export function makeSnap(p) {
  if (!p) return null;
  return {
    id: p.id, rev: p.rev || 1, name: p.name, cat: p.cat, catName: p.catName || catLabel(p.cat),
    src: p.src, style: p.style || "",
    tpl: { t2i: templateFor(p, "t2i"), edit: templateFor(p, "edit") },
    fdefs: fieldDefsFor(p),
  };
}

// The snapshot this node runs with: its own copy, or (no copy yet, e.g. a node from an API file) the live preset.
export function currentSnap(st) {
  if (st.snap && st.snap.id === st.id) return st.snap;
  return makeSnap(findPreset(st.id));
}

// True when the library's version of the picked preset now makes a different text than the node's copy.
export function isOutdated(st) {
  if (!st.snap) return false;
  const live = makeSnap(findPreset(st.snap.id));
  if (!live) return false;
  const a = JSON.stringify([st.snap.style, st.snap.tpl, st.snap.fdefs]);
  const b = JSON.stringify([live.style, live.tpl, live.fdefs]);
  return a !== b;
}

// The mode that really runs: the chosen one if this preset has it, else the other one.
export function effectiveMode(snap, mode) {
  if (!snap) return mode;
  if (snap.tpl?.[mode]) return mode;
  const other = mode === "t2i" ? "edit" : "t2i";
  return snap.tpl?.[other] ? other : mode;
}

// The boxes a template asks for, in order: [{key, label, def}] ("style" is never a box).
export function boxesFor(tpl, fdefs) {
  return templateKeys(tpl).filter((k) => k !== "style").map((k) => ({
    key: k,
    label: fdefs?.[k]?.label || (k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g, " ")),
    def: fdefs?.[k]?.default || "",
  }));
}

export function valuesFor(st, tpl, fdefs, style) {
  const vals = { style: style || "" };
  for (const b of boxesFor(tpl, fdefs)) vals[b.key] = typeof st.fields[b.key] === "string" ? st.fields[b.key] : b.def;
  return vals;
}

export function previewText(st, wiredLabel) {
  const snap = currentSnap(st);
  if (!snap) return "";
  const mode = effectiveMode(snap, st.mode);
  const tpl = snap.tpl?.[mode];
  if (!tpl) return "";
  const vals = valuesFor(st, tpl, snap.fdefs, snap.style);
  if (wiredLabel) vals.subject = wiredLabel;
  return buildText(tpl, vals);
}

// The mode All / Random run in = the mode the face SHOWS (effectiveMode of the picked preset): Edit prompts
// have no Text to image text, so a stored "t2i" must not empty the list (found live 2026-12-14).
export function runMode(st) {
  return effectiveMode(currentSnap(st), st.mode);
}

// The presets "Run: All" (and Random) choose from, with the ones that have no text for that mode left out.
export function allRunList(st) {
  const mode = runMode(st);
  return presetsOf(st.cat).filter((p) => templateFor(p, mode));
}

// What graphToPrompt injects: [{name, template, values}].
export function runItems(st) {
  if (st.run === "all") {
    const mode = runMode(st);
    return allRunList(st).slice(0, MAX_RUN).map((p) => {
      const tpl = templateFor(p, mode);
      return { name: p.name, template: tpl, values: valuesFor(st, tpl, fieldDefsFor(p), p.style) };
    });
  }
  const snap = currentSnap(st);
  if (!snap) return [];
  const mode = effectiveMode(snap, st.mode);
  const tpl = snap.tpl?.[mode];
  if (!tpl) return [];
  return [{ name: snap.name, template: tpl, values: valuesFor(st, tpl, snap.fdefs, snap.style) }];
}
