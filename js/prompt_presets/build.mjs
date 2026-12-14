// Prompt Presets: the final-text builder. A BYTE-IDENTICAL mirror of build_text() in
// nodes/_prompt_presets_helpers.py (the browser uses it for the live preview and Copy;
// Python builds what actually runs, because only Python sees a wired subject).
// Parity test: D:\Claude Tests\_prompt_presets\parity.py. Plain ASCII whitespace classes
// only: Python's \s and JavaScript's \s disagree on a few Unicode spaces (prompt-each.md #37).

export const MAX_TEXT = 20000;
const KEY_RE = /\{([a-z0-9_]+)\}/g;
const GLUE_BEFORE = /(?:,[ \t\n\r]*|[ \t\n\r]+(?:of|with|in|to|at|as|from|for|on|into|like|showing)[ \t\n\r]+)$/i;
// At a sentence start an emptied box also takes a lone full stop after it (never an ellipsis):
// both boxes empty made ". The artwork fills ..." (2026-12-14).
const LEAD_AFTER = /^[ \t\n\r]*(?:,[ \t\n\r]*(?:(?:as|showing)[ \t\n\r]+)?|\.(?!\.))/i;

function stripWs(s) {
  return s.replace(/^[ \t\n\r]+|[ \t\n\r]+$/g, "");
}

export function cleanValue(v) {
  if (typeof v !== "string") return "";
  v = stripWs(v.slice(0, MAX_TEXT));
  return v.replace(/[.,; \t\n\r]+$/, "");
}

function endsSentence(s) {
  const t = stripWs(s);
  return t === "" || ".!?:".includes(t[t.length - 1]);
}

export function tidy(s) {
  s = s.replace(/[ \t]{2,}/g, " ");
  s = s.replace(/[ \t]+([,.;:!?])/g, "$1");
  s = s.replace(/[,;]+([ \t\n\r]*[.!?])/g, "$1");
  s = s.replace(/(?<!\.)\.\.(?!\.)/g, ".");
  s = s.replace(/^[ \t\n\r,;]+/, "");
  s = stripWs(s);
  if (s && s[0] >= "a" && s[0] <= "z") s = s[0].toUpperCase() + s.slice(1);
  return s;
}

// Fill {words}; an empty word takes its glue (", " or " to " / " of " / " as "...) with it.
// Values are never re-scanned, so a box holding "{style}" stays literal text.
export function buildText(template, values) {
  if (typeof template !== "string") return "";
  template = template.slice(0, MAX_TEXT);
  values = values && typeof values === "object" ? values : {};
  let out = "";
  let pos = 0;
  let skipLead = false;
  KEY_RE.lastIndex = 0;
  let m;
  while ((m = KEY_RE.exec(template)) !== null) {
    let chunk = template.slice(pos, m.index);
    if (skipLead) {
      chunk = chunk.replace(LEAD_AFTER, "");
      skipLead = false;
    }
    out += chunk;
    pos = m.index + m[0].length;
    const v = cleanValue(Object.prototype.hasOwnProperty.call(values, m[1]) ? values[m[1]] : undefined);
    if (v) {
      out += v;
      continue;
    }
    const g = GLUE_BEFORE.exec(out);
    if (g && !endsSentence(out.slice(0, g.index))) out = out.slice(0, g.index);
    else if (endsSentence(out)) skipLead = true;
  }
  let tail = template.slice(pos);
  if (skipLead) tail = tail.replace(LEAD_AFTER, "");
  return tidy(out + tail);
}

// The {words} of a template, in order, once each.
export function templateKeys(template) {
  const keys = [];
  if (typeof template !== "string") return keys;
  for (const m of template.matchAll(/\{([a-z0-9_]+)\}/g)) if (!keys.includes(m[1])) keys.push(m[1]);
  return keys;
}
