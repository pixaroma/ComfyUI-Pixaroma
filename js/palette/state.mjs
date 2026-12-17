// Palette Pixaroma: the node's settings and the last result. Plain data, no DOM.
// The settings are saved only once the user changes one (VC#18: an untouched node has no property at all).
export const PROP = "pixPalette";              // { mode, count, text, look, strength, changes, reach }
export const RESULT_PROP = "pixPaletteResult"; // { find: {count, colors}, lock: {colors} }, colors = [[hex, name, share]]
export const MIN_COLORS = 3;
export const MAX_COLORS = 12;
const MAX_LOCK = 32;

const DEFAULTS = { mode: "find", count: 8, text: "", look: "shade", strength: 100, reach: 30 };

const HEX6 = /^#[0-9a-f]{6}$/;

const clampInt = (v, lo, hi, def) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
};

export function readState(node) {
  const raw = node?.properties?.[PROP] || {};
  return {
    mode: raw.mode === "lock" || raw.mode === "change" ? raw.mode : "find",
    count: clampInt(raw.count ?? DEFAULTS.count, MIN_COLORS, MAX_COLORS, DEFAULTS.count),
    text: typeof raw.text === "string" ? raw.text : "",
    look: raw.look === "flat" ? "flat" : "shade",
    strength: clampInt(raw.strength ?? DEFAULTS.strength, 0, 100, DEFAULTS.strength),
    reach: clampInt(raw.reach ?? DEFAULTS.reach, 0, 100, DEFAULTS.reach),
    changes: (Array.isArray(raw.changes) ? [...raw.changes] : [])
      .filter((c) => HEX6.test(c?.[0]) && HEX6.test(c?.[1])).map((c) => [c[0], c[1]]),   // [from, to]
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

function oklab(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

// Change colors: the picture's colors, each with its change. The same color reads a hair different in another picture or
// with another Colors value (#faebd4 / #faebd5), so a change belongs to the NEAREST listed color; one whose color is not
// listed now stays at the end, where it can be seen and removed.
export function changeRows(node) {
  const found = (resultOf(node, "find")?.colors || []).map(([hex, name, share]) => ({ hex, name, share, from: hex, to: null }));
  const labs = found.map((r) => oklab(r.hex));
  const rows = [...found];
  for (const [from, to] of readState(node).changes) {
    const a = oklab(from);
    let best = -1, bestD = 0.05;   // CHANGE_IS_NEAR in _palette_helpers.py
    labs.forEach((b, i) => {
      const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (d < bestD && found[i].to == null) { best = i; bestD = d; }
    });
    if (best >= 0) Object.assign(found[best], { from, to });
    else rows.push({ hex: from, name: "not in this list", share: 0, from, to, away: true });
  }
  return rows;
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
