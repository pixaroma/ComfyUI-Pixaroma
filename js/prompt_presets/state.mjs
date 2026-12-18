// Prompt Presets: what one node keeps (node.properties.pixPresets, VC#9 / VC#11) and what a Run sends.
//
// SNAPSHOT: picking a preset copies its texts into the node (`snap`), and Run: This one uses the copy. So a
// saved workflow makes the same prompt years later even after we improve that preset; the face then shows
// "updated, use the new one" (the user's answer to open question 2, DESIGN.md 11).
// ONE Subject box for every category (improvement 3): `fields` holds only what the user typed, keyed by
// the {word}; a word never typed shows the preset's or the category's default.
import { templateFor, fieldDefsFor, findPreset, presetsOf, MAX_RUN, catLabel, ALL, FAV, RECENT } from "./store.mjs";
import { buildPrompt, templateKeys, exampleStepsAside, splitBackdrop, emptyBackground, canMix, mixTemplate, secondStyle } from "./build.mjs";

export const PROP = "pixPresets";
const typed = (st, key) => typeof st.fields[key] === "string";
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
  // The category still exists but no longer lists the picked preset (a preset moved): on "one" the node follows its
  // preset, so the arrows walk a list it is in. Random / All keep the category: that IS what they run. A list category
  // (Pixa Favorites, members by id) counts as holding its members.
  if (run === "one" && !home && cat !== ALL && cat !== FAV && cat !== RECENT) {
    const p = findPreset(st.id);
    if (p && p.cat && p.cat !== cat && catLabel(p.cat) && !presetsOf(cat, { includeHidden: true }).some((x) => x.id === p.id)) cat = p.cat;
  }
  const out = {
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
  // The second style (Mix with): its own copy, like `snap`. The key exists only while one is picked, so a node
  // without it is saved exactly as before.
  if (validSnap(st.mix) && typeof st.mix.style === "string") {
    out.mix = st.mix;
    // The dice on its row (12-18): a random second style on every Run. Only `true` counts, and the key is only there
    // while it is on, so a node that never used it is saved as before.
    if (out.mix.rnd !== true) delete out.mix.rnd;
  }
  return out;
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
  const s = {
    id: p.id, rev: p.rev || 1, name: p.name, cat: p.cat, catName: p.catName || catLabel(p.cat),
    src: p.src, style: p.style || "",
    tpl: { t2i: templateFor(p, "t2i"), edit: templateFor(p, "edit") },
    fdefs: presetDefs(p),
  };
  // The style's own fallback background (12-18), copied like its words so an old workflow keeps its prompt. The key
  // only when there is one: a copy of a preset without it is saved exactly as before.
  if (groundOf(p)) s.ground = groundOf(p);
  return s;
}
// A preset's (or a copy's) own fallback background, or ""
export const groundOf = (p) => (typeof p?.ground === "string" ? p.ground.trim() : "");

// The node's own copy, taken with the first thing the user does on it, whatever that is (12-17: a fresh node where only
// the Subject was typed had none, so a later improvement of the style changed the saved workflow's prompt without the
// "newer version" bar). Called right before a write that happens anyway, never on load or render (VC#18).
export function keepSnap(st) {
  if (!st.snap || st.snap.id !== st.id) st.snap = makeSnap(findPreset(st.id)) || st.snap;
  return st;
}

// The boxes' examples, with the backdrop an example subject ends in moved to the Background box (splitBackdrop). Not
// for a preset whose Edit text shows the subject: that mode has no Background box, so the backdrop would be lost.
export function boxDefs(fdefs, editTpl) {
  const s = fdefs?.subject;
  if (!s || fdefs.background) return fdefs || {};
  if (editTpl?.includes("{subject}") && !editTpl.includes("{background}")) return fdefs;
  const [subject, background] = splitBackdrop(s.default);
  return background
    ? { ...fdefs, subject: { ...s, default: subject }, background: { label: "Background", default: background } } : fdefs;
}

// mode = the one that runs: in Text to image the backdrop always has its own box
export const presetDefs = (p, mode = "edit") => boxDefs(fieldDefsFor(p), mode === "edit" ? templateFor(p, "edit") : "");

// The snapshot this node runs with: its own copy, or (no copy yet, e.g. a node from an API file) the live preset.
// A copy from before the Background box still has the backdrop inside its example subject. It stays so (the same
// prompt as ever) until a background is typed or wired: then that one takes its place, never both.
export function currentSnap(st, bgWired = false) {
  const s = st.snap;
  if (!s || s.id !== st.id) return makeSnap(findPreset(st.id));
  return bgWired || typed(st, "background") ? { ...s, fdefs: boxDefs(s.fdefs, effectiveMode(s, st.mode) === "edit" ? s.tpl.edit : "") } : s;
}

// True when the library's version of the picked preset now makes a different text than the node's copy.
export function isOutdated(st) {
  if (!st.snap) return false;
  const live = makeSnap(findPreset(st.snap.id));
  if (!live) return false;
  // boxDefs: a copy made before the Background box (its backdrop still inside the subject) is the same text
  const a = JSON.stringify([st.snap.style, st.snap.tpl, boxDefs(st.snap.fdefs, st.snap.tpl.edit), groundOf(st.snap)]);
  const b = JSON.stringify([live.style, live.tpl, live.fdefs, groundOf(live)]);
  return a !== b;
}

// The second style's copy differs from the library: only its style words are used
export function isMixOutdated(st) {
  const live = st.mix && findPreset(st.mix.id);
  return !!live && (live.style || "") !== st.mix.style;
}

// A copy of the second style that keeps the dice as it was
export function mixSnap(p, rnd) {
  const m = makeSnap(p);
  if (m && rnd) m.rnd = true;
  return m;
}

// ---- Mix with -------------------------------------------------------------------------------------------------
// Both styles need the plain form "{style}, showing {subject}" in Text to image. A preset with its own sentence, an Edit
// prompt or a changed template has no safe place for a second style, so it is not offered (never a guess).
export const mixable = (p) => canMix(templateFor(p, "t2i"), p?.style);
// The second style's own copy still fits (a preset of their own can get its own sentence, then Use the new one)
export const secondFits = (st) => !!st.mix && canMix(st.mix.tpl.t2i, st.mix.style);
// The second style for this text, or null: Edit mode, a text it does not fit in, the same style twice
function mixFor(st, id, tpl, style, mode) {
  return st.mix && st.mix.id !== id && mode === "t2i" && canMix(tpl, style) && secondFits(st) ? st.mix : null;
}
// For the face: { on: the second style or null, why: why the preset shown cannot be mixed ("" = it can) }
export function mixState(st, snap, mode) {
  if (!snap) return { on: null, why: "" };
  const why = mode !== "t2i" ? (snap.tpl?.t2i ? "Mixing works in Text to image only" : "Edit prompts cannot be mixed")
    : !canMix(snap.tpl?.t2i, snap.style) ? "This preset cannot be mixed" : st.mix?.id === snap.id ? "Both styles are the same"
    : st.mix && !secondFits(st) ? "The second style has its own sentence now" : "";
  return { on: mixFor(st, snap.id, snap.tpl?.[mode], snap.style, mode), why };
}
const pairName = (name, mix) => (mix ? name + " + " + mix.name : name);

// ---- The random second style (the dice, 12-18) ---------------------------------------------------------------------
// It is drawn from the CATEGORY of the second style picked (pick a style of another category to draw from there),
// from the presets that can be mixed, never the first style itself. The category of a copy that is gone: the one
// its preset lives in now.
export const mixRandom = (st) => !!st.mix?.rnd;
export function mixCat(st) {
  if (!st.mix) return "";
  return catLabel(st.mix.cat) ? st.mix.cat : findPreset(st.mix.id)?.cat || st.mix.cat;
}
export const mixCatName = (st) => catLabel(mixCat(st)) || st.mix?.catName || "its category";
export const secondPool = (st) => presetsOf(mixCat(st)).filter(mixable);
// One random second style for the first style `firstId`, or null when there is none to draw (the copy on the node
// then stays). Not the last pick again while there is another one.
export function drawSecond(st, firstId, rand = Math.random, pool = secondPool(st)) {
  let list = pool.filter((p) => p.id !== firstId);
  const fresh = list.filter((p) => p.id !== st.mix?.id);
  if (fresh.length) list = fresh;
  return list.length ? list[Math.floor(rand() * list.length)] : null;
}

// The mode that really runs: the chosen one if this preset has it, else the other one.
export function effectiveMode(snap, mode) {
  if (!snap) return mode;
  if (snap.tpl?.[mode]) return mode;
  const other = mode === "t2i" ? "edit" : "t2i";
  return snap.tpl?.[other] ? other : mode;
}

// Text to image puts the Background behind the subject. An Edit text keeps the picture's own background, so it has
// the box only when its own words ask for {background}.
const takesBg = (tpl, mode) => mode === "t2i" && typeof tpl === "string" && tpl.includes("{subject}");

// The boxes a text asks for, in order: [{key, label, def}] ("style" is never a box). Background comes right
// after Subject.
export function boxesFor(tpl, fdefs, mode) {
  const keys = templateKeys(tpl).filter((k) => k !== "style");
  if (takesBg(tpl, mode) && !keys.includes("background")) keys.splice(keys.indexOf("subject") + 1, 0, "background");
  return keys.map((k) => ({
    key: k,
    label: fdefs?.[k]?.label || (k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g, " ")),
    def: fdefs?.[k]?.default || "",
  }));
}

export function valuesFor(st, tpl, fdefs, style, mode) {
  const vals = { style: style || "" };
  for (const b of boxesFor(tpl, fdefs, mode)) vals[b.key] = typeof st.fields[b.key] === "string" ? st.fields[b.key] : b.def;
  return vals;
}

// The example background steps aside: the subject is the user's own, and it is empty or says where it is.
export function bgStandsDown(st, fdefs) {
  return !typed(st, "background") && typed(st, "subject") && st.fields.subject !== (fdefs?.subject?.default || "")
    && exampleStepsAside(st.fields.subject);
}

// One preset's text for the face, Copy and the gallery. wired = { subject, background } stand-ins for the wires.
export function finalText(st, tpl, fdefs, style, mode, wired = null, mix = null, ground = "") {
  const vals = valuesFor(st, tpl, fdefs, style, mode);
  const auto = !wired?.background && !wired?.subject && bgStandsDown(st, fdefs);
  if (wired?.subject) vals.subject = wired.subject;
  if (wired?.background) vals.background = wired.background;
  if (mix) vals.style_b = secondStyle(mix.style);
  return buildPrompt(mix ? mixTemplate(tpl) : tpl, vals, takesBg(tpl, mode), auto, !!wired?.subject, ground);
}

// The words this node's empty Background box brings in, or "" (the box says so in grey).
export function emptyBgWords(st, bgWired, subjWired) {
  const snap = subjWired || bgWired ? null : currentSnap(st);
  const mode = snap && effectiveMode(snap, st.mode);
  const tpl = snap?.tpl?.[mode];
  if (!takesBg(tpl, mode)) return "";
  const v = valuesFor(st, tpl, snap.fdefs, snap.style, mode);
  return emptyBackground(tpl, v.subject, bgStandsDown(st, snap.fdefs) ? "" : v.background, groundOf(snap));
}

export function previewText(st, wired) {
  const snap = currentSnap(st, !!wired?.background);
  if (!snap) return "";
  const mode = effectiveMode(snap, st.mode);
  const tpl = snap.tpl?.[mode];
  return tpl ? finalText(st, tpl, snap.fdefs, snap.style, mode, wired, mixState(st, snap, mode).on, groundOf(snap)) : "";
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

// What graphToPrompt injects: [{name, template, values, bg, bgEx, subjEx, ground?}]. Python joins the Background, because only
// Python sees the wires: bg = this text takes one, bgEx / subjEx = the box still holds its example.
// With the dice on in All, every preset of the list gets its own random second style here (`rand`), so the name
// output carries the pair that really ran. This one / Random draw theirs in the graphToPrompt pre-pass, on the node.
export function runItems(st, bgWired = false, rand = Math.random) {
  const pool = st.run === "all" && mixRandom(st) ? secondPool(st) : null;
  // ground: the FIRST style's own fallback background (a mix keeps the first style's subject and ending, #56)
  const item = (id, name, tpl, fdefs, style, mode, ground) => {
    // no "last pick" to avoid in All: the style shown on the row must come up too (review 12-18: it never did)
    const drawn = pool && mode === "t2i" && canMix(tpl, style) ? drawSecond({ ...st, mix: null }, id, rand, pool) : null;
    const mix = mixFor(drawn ? { ...st, mix: makeSnap(drawn) } : st, id, tpl, style, mode);
    const values = valuesFor(st, tpl, fdefs, style, mode);
    if (mix) values.style_b = secondStyle(mix.style);
    const out = {
      name: pairName(name, mix), template: mix ? mixTemplate(tpl) : tpl, values, bg: takesBg(tpl, mode),
      bgEx: !typed(st, "background"), subjEx: !typed(st, "subject") || st.fields.subject === (fdefs?.subject?.default || ""),
    };
    // only when there is one: a preset without it sends exactly what it sent before (ComfyUI's cache stays valid)
    if (ground && out.bg) out.ground = ground;
    return out;
  };
  if (st.run === "all") {
    const mode = runMode(st);
    return allRunList(st).slice(0, MAX_RUN).map((p) =>
      item(p.id, p.name, templateFor(p, mode), presetDefs(p, mode), p.style, mode, groundOf(p)));
  }
  const snap = currentSnap(st, bgWired);
  if (!snap) return [];
  const mode = effectiveMode(snap, st.mode);
  const tpl = snap.tpl?.[mode];
  return tpl ? [item(snap.id, snap.name, tpl, snap.fdefs, snap.style, mode, groundOf(snap))] : [];
}
