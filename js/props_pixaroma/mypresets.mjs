// Props Pixaroma - "My presets": the user's own saved shapes, per prop. ONE JSON blob in the UNREGISTERED ComfyUI
// setting "Pixaroma.Props.MyPresets" (the Prompt library's pattern, prompt.md / Vue Compat #20): it lives in ComfyUI's
// user settings, outside the plugin folder (survives updates), private, never in a workflow. A workflow that uses a
// preset stores the VALUES too (state.objects[i].P), so it opens the same on a PC without that preset.
import { app } from "../../../scripts/app.js";

const KEY = "Pixaroma.Props.MyPresets";
let _cache = null;

function settings() {
  const s = app.ui?.settings;
  return s && typeof s.getSettingValue === "function" ? s : null;
}

/** { [propId]: [{ name, v }] } (a copy). */
export function getMine() {
  if (_cache) return _cache;
  const s = settings();
  if (!s) return {};
  let raw = s.getSettingValue(KEY);
  let o = {};
  try { o = typeof raw === "string" ? JSON.parse(raw) : (raw && typeof raw === "object" ? raw : {}); } catch (_e) { o = {}; }
  const out = {};
  for (const [id, list] of Object.entries(o || {})) {
    if (!/^[a-z0-9_]{1,40}$/.test(id) || !Array.isArray(list)) continue;
    out[id] = list.filter((u) => u && typeof u.name === "string" && u.v && typeof u.v === "object")
      .slice(0, 100).map((u) => ({ name: u.name.slice(0, 60), v: { ...u.v } }));
  }
  _cache = out;
  return out;
}

function save(o) {
  _cache = o;
  const s = app.ui?.settings;
  if (!s) return;
  const json = JSON.stringify(o);
  try {
    if (typeof s.setSettingValueAsync === "function") s.setSettingValueAsync(KEY, json);
    else if (typeof s.setSettingValue === "function") s.setSettingValue(KEY, json);
  } catch (e) { console.warn("[Pixaroma.Props] My presets could not be saved", e); }
}

/** Add (or replace by name) a preset for a prop; returns the name actually used. */
export function addMine(id, name, P) {
  const o = { ...getMine() };
  const list = [...(o[id] || [])];
  const nm = (String(name || "").trim() || `My ${id} ${list.length + 1}`).slice(0, 60);
  const i = list.findIndex((u) => u.name === nm);
  if (i >= 0) list[i] = { name: nm, v: { ...P } }; else list.push({ name: nm, v: { ...P } });
  o[id] = list;
  save(o);
  return nm;
}

export function deleteMine(id, name) {
  const o = { ...getMine() };
  o[id] = (o[id] || []).filter((u) => u.name !== name);
  if (!o[id].length) delete o[id];
  save(o);
}
