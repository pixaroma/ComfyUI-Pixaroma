// Palette Pixaroma: the node's settings and the last result. Plain data, no DOM.
// The settings are saved only once the user changes one (VC#18: an untouched node has no property at all).
export const PROP = "pixPalette";              // { mode, count, text, look, strength }
export const RESULT_PROP = "pixPaletteResult"; // { find: {count, colors}, lock: {colors} }, colors = [[hex, name, share]]
export const MIN_COLORS = 3;
export const MAX_COLORS = 12;
const MAX_LOCK = 32;

const DEFAULTS = { mode: "find", count: 8, text: "", look: "shade", strength: 100 };

const clampInt = (v, lo, hi, def) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
};

export function readState(node) {
  const raw = node?.properties?.[PROP] || {};
  return {
    mode: raw.mode === "lock" ? "lock" : "find",
    count: clampInt(raw.count ?? DEFAULTS.count, MIN_COLORS, MAX_COLORS, DEFAULTS.count),
    text: typeof raw.text === "string" ? raw.text : "",
    look: raw.look === "flat" ? "flat" : "shade",
    strength: clampInt(raw.strength ?? DEFAULTS.strength, 0, 100, DEFAULTS.strength),
  };
}

export function writeState(node, patch) {
  const now = readState(node);
  const st = { ...now, ...patch };
  if (JSON.stringify(st) === JSON.stringify(now)) return;   // a click on what is already on is not a change
  node.properties = node.properties || {};
  node.properties[PROP] = st;
}

// The same reading as _palette_helpers.parse_hex_list (keep the two in step).
const HEX_RE = /#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-zA-Z])|(?<![0-9a-zA-Z#])(?=[0-9a-fA-F]*[0-9])([0-9a-fA-F]{6})(?![0-9a-zA-Z])/g;
export function parseHexList(text) {
  const out = [];
  for (const m of String(text || "").matchAll(HEX_RE)) {
    let h = (m[1] || m[2]).toLowerCase();
    if (h.length === 3) h = [...h].map((c) => c + c).join("");
    h = "#" + h;
    if (!out.includes(h)) out.push(h);
    if (out.length >= MAX_LOCK) break;
  }
  return out;
}

export function resultOf(node, mode) {
  const r = node?.properties?.[RESULT_PROP]?.[mode];
  return Array.isArray(r?.colors) ? r : null;
}

// Keep the last Run on the node, only when it really differs (a cached Run re-sends the same one).
export function storeResult(node, data) {
  if (!data || !Array.isArray(data.colors)) return;
  const mode = data.mode === "lock" ? "lock" : "find";
  const entry = mode === "find" ? { count: data.count, colors: data.colors } : { colors: data.colors };
  const all = node.properties?.[RESULT_PROP] || {};
  if (JSON.stringify(all[mode]) === JSON.stringify(entry)) return;
  node.properties = node.properties || {};
  node.properties[RESULT_PROP] = { ...all, [mode]: entry };
}

export function shareText(share) {
  if (share == null) return "";
  const p = share * 100;
  return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`;
}

// What the face lists: the last Run, or for Lock the codes typed now (the name and share come with the Run).
export function shownColors(node, mode, wired) {
  const res = resultOf(node, mode);
  if (mode === "find" || wired) {
    return { colors: res?.colors || [], stale: mode === "find" && !!res && res.count !== readState(node).count };
  }
  const known = new Map((res?.colors || []).map((c) => [c[0], c]));
  const hexes = parseHexList(readState(node).text);
  // other codes than the last Run's: its shares no longer hold, its names do
  const same = !!res && hexes.join() === res.colors.map((c) => c[0]).join();
  return { colors: hexes.map((h) => [h, known.get(h)?.[1] || "", same ? known.get(h)[2] : null]), stale: false };
}
