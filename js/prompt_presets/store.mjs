// Prompt Presets: the library in the browser. OURS (shipped, read only) merged with THEIRS
// (one user file: own presets, edited copies of ours, hidden, favorites, template edits, order).
// Ids are the keys everywhere, never names (DESIGN.md 4a). The server re-reads both files on
// every load; a save sends the user file's `rev` and is refused when another tab saved first.
import { app } from "../../../scripts/app.js";
import { api } from "../../../scripts/api.js";
import * as SHARED from "../shared/index.mjs";   // `* as`: a stale cached module gives undefined, not a link error

let LIB = null;          // { ours, user, userError }
let loading = null;
let retryMs = 2000, retryTimer = 0;
let merged = null;       // cache of the merged view, dropped on every change
const listeners = new Set();
const RECENT_KEY = "pixaroma.promptPresets.recent";
export const FAV = "fav";
export const RECENT = "recent";
// "All presets" in the node's Category list (12-16, the user: Random from every preset): the gallery's own id for
// its All presets place, so the gallery opens there too. Never a real category (user ids are "u-" + hex).
export const ALL = "all";
export const MAX_RUN = 150;   // every category whole (biggest 143, 12-18); nodes/_prompt_presets_helpers.py MAX_ITEMS

// While the gallery is open its window covers ComfyUI's toasts, so it takes the messages itself.
let toastSink = null;
export function setToastSink(fn) { toastSink = fn; }
export function toast(detail, severity = "info") {
  if (toastSink) { try { toastSink(detail, severity); return; } catch (_e) { /* fall through */ } }
  try {
    app.extensionManager?.toast?.add({ severity, summary: "Prompt Presets", detail, life: 4000 });
  } catch (_e) { /* a missing toast never breaks the node */ }
}

export function lib() { return LIB; }
export function onLibraryChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function changed() {
  merged = null;
  for (const fn of [...listeners]) { try { fn(); } catch (e) { console.error("Pixaroma.PromptPresets", e); } }
}

export function loadLibrary(force = false) {
  if (LIB && !LIB.failed && !force) return Promise.resolve(LIB);
  if (loading) return loading;
  loading = (async () => {
    try {
      const r = await api.fetchApi("/pixaroma/api/prompt_presets", { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const j = await r.json();
      retryMs = 2000;
      LIB = { ours: j.ours || { categories: [], presets: [] }, user: j.user || emptyUser(), userError: !!j.userError };
    } catch (e) {
      console.error("Pixaroma.PromptPresets: library load failed", e);
      if (!LIB) LIB = { ours: { categories: [], presets: [] }, user: emptyUser(), userError: false, failed: true };
      // One lost request must not leave every node empty until a page reload: ask again, 2 s, 4 s ... 60 s apart
      if (LIB.failed && !retryTimer) {
        retryTimer = setTimeout(() => { retryTimer = 0; if (LIB?.failed) loadLibrary(); }, retryMs);
        retryMs = Math.min(60000, retryMs * 2);
      }
    } finally {
      loading = null;
    }
    changed();
    return LIB;
  })();
  return loading;
}

function emptyUser() {
  return { version: 1, rev: 0, categories: [], presets: [], hidden: [], favorites: [], template_overrides: {},
    order: { mode: "ours", categories: [] } };
}

// ---- the merged view ---------------------------------------------------------------------
// = the TESTED template of our own categories (medium first; prompt-presets.md #17): a new category of yours, and one
// of ours that an update took away while presets of yours are still in it
export const T2I_NEW = "{style}, showing {subject}. The background fills the whole picture.";
export const EDIT_NEW = "Turn this picture into {style}. Keep the subject, the pose and the composition.";
export const SUBJ_NEW = "a red fox sitting in the snow";

// "retro-eras" -> "Retro Eras": the name of a category that is gone is in no file any more
const nameFromId = (id) => (id.startsWith("u-") ? "My presets" : id.split("-").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ") || id);

function build() {
  if (merged) return merged;
  const ours = LIB?.ours || { categories: [], presets: [] };
  const user = LIB?.user || emptyUser();
  const hidden = new Set(user.hidden || []);
  const favs = new Set(user.favorites || []);
  const tov = user.template_overrides || {};
  const cats = [];
  const catById = new Map();
  for (const c of ours.categories || []) {
    const t = { ...(c.templates || {}) };
    const o = tov[c.id];
    if (o) for (const m of ["t2i", "edit"]) if (typeof o[m] === "string") t[m] = o[m];
    const cc = { ...c, templates: t, ourTemplates: c.templates || {}, src: "ours", edited: !!o,
      hidden: hidden.has("cat:" + c.id) };
    cats.push(cc); catById.set(c.id, cc);
  }
  for (const c of user.categories || []) {
    const cc = { ...c, group: "Mine", src: "mine", hidden: hidden.has("cat:" + c.id) };
    cats.push(cc); catById.set(c.id, cc);
  }
  const edits = new Map();
  for (const p of user.presets || []) if (p.replaces) edits.set(p.replaces, p);
  const presets = [];
  const byId = new Map();
  const add = (p) => { presets.push(p); byId.set(p.id, p); };
  for (const p of ours.presets || []) {
    const e = edits.get(p.id);
    const base = e ? { ...p, ...e, id: p.id, cat: catById.has(e.cat) ? e.cat : p.cat, src: "edited", ours: p,
      text: e.text,   // THEIR own texts or none: an emptied "Own text" must not bring ours back
      outdated: (e.base_rev || 0) < (p.rev || 1) } : { ...p, src: "ours" };
    add(base);
  }
  // Nothing of THEIRS may vanish when an update drops a preset or a category of ours (12-17). An edited copy whose
  // original is gone stays an edited copy (the file keeps `replaces`: without it the server refuses the id and the
  // preset would be lost), marked `orphan`. A category that is gone comes back under its old id, in Mine, with the
  // general template. Not while our own list is empty (a broken presets.json): then everything would look orphaned,
  // so only their own presets in their own categories are shown.
  const keepCat = (id) => {
    if (catById.has(id)) return;
    const o = tov[id] || {};
    const cc = { id, name: nameFromId(id), group: "Mine", src: "lost", edited: !!tov[id], hidden: hidden.has("cat:" + id),
      templates: { t2i: typeof o.t2i === "string" ? o.t2i : T2I_NEW, edit: typeof o.edit === "string" ? o.edit : EDIT_NEW },
      fields: { subject: { label: "Subject", default: SUBJ_NEW } } };
    cats.push(cc); catById.set(id, cc);
  };
  const haveOurs = presets.length > 0;
  for (const p of user.presets || []) {
    if (p.replaces && byId.has(p.replaces)) continue;
    if (!haveOurs && (p.replaces || !catById.has(p.cat))) continue;
    keepCat(p.cat);
    add(p.replaces ? { ...p, id: p.replaces, src: "edited", orphan: true } : { ...p, src: "mine" });
  }
  for (const p of presets) {
    p.hidden = hidden.has(p.id);
    p.fav = favs.has(p.id);
    p.catName = catById.get(p.cat)?.name || "";
  }
  merged = { cats, catById, presets, byId };
  return merged;
}

// "Pixaroma" = our own picks (Pixa Moodboard, 12-16: looks the user found and liked), after Edit prompts, before Mine
const GROUP_ORDER = ["Art styles", "Photo looks", "Edit prompts", "Pixaroma", "Mine"];
export function orderMode() { return LIB?.user?.order?.mode || "ours"; }
// Presets are A-Z unless the user picked "Our order" in the gallery (the user, 12-15: a name you know is found faster)
export function presetOrder() { return LIB?.user?.order?.presets === "ours" ? "ours" : "az"; }

// Categories in the user's chosen order (Our order / A-Z inside each group / My order).
export function categories({ includeHidden = false } = {}) {
  const m = build();
  let list = m.cats.filter((c) => includeHidden || !c.hidden);
  const mode = orderMode();
  const g = (c) => { const i = GROUP_ORDER.indexOf(c.group); return i < 0 ? 9 : i; };
  if (mode === "az") {
    list = [...list].sort((a, b) => g(a) - g(b) || a.name.localeCompare(b.name));
  } else if (mode === "mine") {
    const ord = LIB?.user?.order?.categories || [];
    const pos = (c) => { const i = ord.indexOf(c.id); return i < 0 ? 1e6 + m.cats.indexOf(c) : i; };
    list = [...list].sort((a, b) => pos(a) - pos(b));
  } else {
    list = [...list].sort((a, b) => g(a) - g(b) || m.cats.indexOf(a) - m.cats.indexOf(b));
  }
  return list;
}

export function category(id) { return build().catById.get(id) || null; }
export function findPreset(id) { return build().byId.get(id) || null; }
export function allPresets() { return build().presets; }

export function favorites() { return (LIB?.user?.favorites || []).map(findPreset).filter((p) => p && !p.hidden); }
export function recent() {
  let ids = [];
  try { ids = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); } catch (_e) { ids = []; }
  return (Array.isArray(ids) ? ids : []).map(findPreset).filter((p) => p && !p.hidden);
}
export function pushRecent(id) {
  try {
    let ids = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    if (!Array.isArray(ids)) ids = [];
    ids = [id, ...ids.filter((x) => x !== id)].slice(0, 10);
    localStorage.setItem(RECENT_KEY, JSON.stringify(ids));
  } catch (_e) { /* private mode: no recent list, nothing breaks */ }
}

// The presets of one category (or Favorites / Recent), in the chosen preset order.
export function presetsOf(catId, { includeHidden = false } = {}) {
  if (catId === FAV) return favorites();
  if (catId === RECENT) return recent();
  // Every shown category in its list order, each A-Z: a hidden category or preset stays out, like the node's search
  // A list category (Pixa Favorites) adds only its OWN presets here: its members already come from their home
  // category, so All / Mix never run a favourite twice (the user, 12-18: favourites are copies, not moved).
  if (catId === ALL) return categories().flatMap((c) => presetsOf(c.id, { includeHidden, ownOnly: true }));
  const m = build();
  const ok = (p) => includeHidden || !p.hidden;
  let list = m.presets.filter((p) => p.cat === catId && ok(p));
  const mem = arguments[1]?.ownOnly ? null : m.catById.get(catId)?.members;
  if (Array.isArray(mem)) {
    // 12-18 a category that LISTS presets of other categories by id; each keeps its home (template, fields, rev)
    const seen = new Set(list.map((p) => p.id));
    list = [...mem.map((id) => m.byId.get(id)).filter((p) => p && !seen.has(p.id) && ok(p) && !m.catById.get(p.cat)?.hidden), ...list];
  }
  return presetOrder() === "az" ? [...list].sort((a, b) => a.name.localeCompare(b.name)) : list;
}
// A category that lists presets of other categories by id (Pixa Favorites)
export const isListCat = (id) => Array.isArray(build().catById.get(id)?.members);

// Search text without accents, for the gallery's search AND the node's (12-15, prompts in other languages): marks
// dropped after NFD on both sides ("acuarela" finds "acuarelă"), plus the letters that carry no separate mark
// (Polish l with stroke, Danish o with slash, German sharp s...; review 12-15: "lodz" did not find "Łódź").
const FOLD_MAP = { "ß": "ss", "ł": "l", "đ": "d", "ð": "d", "ø": "o", "æ": "ae", "œ": "oe", "ı": "i", "þ": "th" };
export function foldText(s) {
  return String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[ßłđðøæœıþ]/g, (m) => FOLD_MAP[m]);
}

export function catLabel(catId) {
  if (catId === FAV) return "★ Favorites";
  if (catId === RECENT) return "Recent";
  if (catId === ALL) return "All presets";
  return category(catId)?.name || "";
}

// The text a preset runs with in a mode: its own text, else its category's template. null = no such mode.
export function templateFor(p, mode) {
  if (!p) return null;
  const own = p.text?.[mode];
  if (typeof own === "string" && own.trim()) return own;
  const t = category(p.cat)?.templates?.[mode];
  return typeof t === "string" && t.trim() ? t : null;
}

export function fieldDefsFor(p) {
  return { ...(category(p?.cat)?.fields || {}), ...(p?.fields || {}) };
}

export function pictureUrl(p) {
  if (!p) return "";
  if (p.picture_data) return p.picture_data;
  if (p.src !== "mine" && p.picture) return ourPicture(p.picture);
  if (p.ours?.picture) return ourPicture(p.ours.picture);
  return "";
}

// The version goes INSIDE the url before pixApiUrl wraps it: a hosted ComfyUI appends its auth token at the
// END, so anything glued on after the wrap lands behind the token (hosted-urls.md #4). Same route as pixAsset.
function ourPicture(file) {
  const rel = "prompt_presets/pictures/" + String(file).replace(/^\/+/, "");
  return SHARED.pixApiUrl("/pixaroma/api/asset?path=" + encodeURIComponent(rel) + "&v=" + encodeURIComponent(SHARED.PIXAROMA_JS_VERSION || ""));
}

// "flux2-klein" was tested on the 9B model (12-15 night, 4 steps), so the label names it: the 4B may differ.
// "ming-0.2" = Ming Image 0.2 (text to image only, 12-15 night).
// The face line uses SHORT names so four models fit on one line (the user 12-16: the long ones were cut after the
// third); the hover text (`testedTip`) gives the full names and the models where the preset came out weak.
const MODEL_NAMES = { "ideogram-4.6": "Ideogram", "flux2-klein": "Klein 9B", "ming-0.2": "Ming", krea2: "Krea" };
const MODEL_FULL = { "ideogram-4.6": "Ideogram 4.6", "flux2-klein": "Flux 2 Klein 9B", "ming-0.2": "Ming Image 0.2", krea2: "Krea 2" };
export function modelName(k, full = false) { return (full ? MODEL_FULL[k] : MODEL_NAMES[k]) || k; }
const isWeak = (v) => v === "weak" || v === "fails";
// "Ideogram, Krea" for a mode, or "" when nothing is marked as working.
export function worksOn(p, mode, full = false) {
  const t = p?.tested || {};
  return Object.keys(t).filter((k) => t[k]?.[mode] === "works").map((k) => modelName(k, full)).join(", ");
}
// The models where a mode was TESTED and came back weak or failed. The face shows it only when the preset works
// on none (instead of "Not tested yet"); the hover text always shows it.
export function weakOn(p, mode, full = false) {
  const t = p?.tested || {};
  return Object.keys(t).filter((k) => isWeak(t[k]?.[mode])).map((k) => modelName(k, full)).join(", ");
}
// Hover text for the works line: full model names, one line for works and one for weak, "" when untested.
export function testedTip(p, mode) {
  const w = worksOn(p, mode, true), weak = weakOn(p, mode, true);
  return [w && "Works on: " + w, weak && "Weak on: " + weak].filter(Boolean).join("\n");
}

// Two styles mixed: the models where BOTH came out well. "" = none; null = one of them was never tested.
export function worksOnBoth(a, b, mode, full = false) {
  const ta = a?.tested || {}, tb = b?.tested || {};
  if (!Object.values(ta).some((t) => t?.[mode]) || !Object.values(tb).some((t) => t?.[mode])) return null;
  return Object.keys(ta).filter((k) => ta[k]?.[mode] === "works" && tb[k]?.[mode] === "works").map((k) => modelName(k, full)).join(", ");
}

// ---- saving the user file ------------------------------------------------------------------
let saving = Promise.resolve();
// mutate(copy) changes a deep copy of the user file; returns false to cancel. Saves are queued, so
// two quick clicks never send the same rev twice.
export function saveUser(mutate) {
  const run = async () => {
    if (!LIB || LIB.failed) await loadLibrary();
    if (LIB.failed) { toast("The presets could not be loaded, so nothing can be saved yet.", "error"); return false; }
    if (LIB.userError) {
      toast("Your presets file could not be read, so nothing is saved until it is fixed or moved.", "error");
      return false;
    }
    const copy = JSON.parse(JSON.stringify(LIB.user || emptyUser()));
    if (mutate(copy) === false) return false;
    let j;
    try {
      const r = await api.fetchApi("/pixaroma/api/prompt_presets/save", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rev: LIB.user.rev || 0, data: copy }),
      });
      j = await r.json();
    } catch (e) {
      toast("Could not save your presets: " + (e?.message || e), "error");
      return false;
    }
    if (!j?.ok) {
      toast(j?.message || "Could not save your presets.", j?.conflict ? "warn" : "error");
      if (j?.conflict) await loadLibrary(true);
      return false;
    }
    copy.rev = j.rev;
    LIB.user = copy;
    changed();
    return true;
  };
  saving = saving.then(run, run);
  return saving;
}

export function toggleFavorite(id) {
  return saveUser((u) => {
    const s = new Set(u.favorites || []);
    if (s.has(id)) s.delete(id); else s.add(id);
    u.favorites = [...s];
  });
}

export function setHidden(ids, hide) {
  return saveUser((u) => {
    const s = new Set(u.hidden || []);
    for (const id of ids) { if (hide) s.add(id); else s.delete(id); }
    u.hidden = [...s];
  });
}

export function newUserId() {
  const a = new Uint8Array(5);
  crypto.getRandomValues(a);
  return "u-" + [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
}
