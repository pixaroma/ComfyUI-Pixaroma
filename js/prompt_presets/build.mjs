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

// ---- the Background box (12-17): a second value, put right behind the subject --------------------------------
// It is JOINED to the subject instead of being a word of every template, so the user's own presets, edited copies
// and snapshots saved before the box existed all take it, and an EMPTY background gives exactly the old prompt.
// A template that has its own {background} word gets the value there instead.
const WS = "[ \\t\\n\\r]+";
const PREPS = "in|on|at|under|inside|against|near|by|beside|through|across|over|above|outside|behind|along|around|among"
  + "|into|within|beneath|between|before";
const PLACES = "background|backdrop|paper|street|highway|road|alley|sidewalk|city|town|village|market|square|park|garden|yard"
  + "|courtyard|field|meadow|lawn|grass|forest|clearing|prairie|savanna|bamboo|woods|wood|jungle|swamp|desert|dunes?|sand|beach|shore|coast|sea|ocean|water"
  + "|lake|pond|river|stream|waterfall|harbou?r|pier|bridge|island|cliff|mountain|mountainside|hill|hillside|valley|canyon"
  + "|cave|snow|ice|rain|fog|mist|storm|sky|clouds?|outer space|deep space|moon|stars|sunset|sunrise|dusk|dawn|night|room|bedroom|kitchen"
  + "|bathroom|office|studio|workshop|garage|library|school|classroom|cafe|bar|restaurant|shop|store|museum|gallery|church"
  + "|temple|castle|palace|house|home|barn|farm|tower|station|train|stage|stadium|arena|gym|rooftop|balcony|porch|window|ballroom|hallway|airport|mars|arctic"
  + "|windowsill|doorway|wall|floor|table|desk|shelf|bench|pedestal|ruins|battlefield|landscape|scene";
const SCENES = "landscape|cityscape|seascape|skyline|scenery|coastline|village|city|town|street|forest|jungle|valley|beach"
  + "|harbou?r|meadow|garden|mountain|mountains|waterfall|canyon|desert|river|lake|island";
const WORDS = "(?:[^ \\t\\n\\r,.;:!?]+" + WS + "){0,4}";
// "in space" on its own only: "in view with space around it" is not a place
const PLACE_RE = new RegExp("(?:^|[^a-z])(?:(?:" + PREPS + ")" + WS + WORDS + "(?:" + PLACES + ")s?|in" + WS
  + "space)(?![a-z])", "i");
const SCENE_RE = new RegExp("^" + WORDS + "(?:" + SCENES + ")s?(?:$|[,.;]|" + WS
  + "(?:with|at|in|under|by|on|of|and|from|during|near|after|before|covered|full|seen)(?![a-z]))", "i");

// True when the subject already says where it is ("a wolf on a snowy mountain", "a village by the sea"): the
// EXAMPLE background of a preset then stands down. A background the user typed or wired is always used.
export function namesPlace(subject) {
  const s = cleanValue(subject);
  return PLACE_RE.test(s) || SCENE_RE.test(s);
}

// The example background goes when the user's own subject is empty (nothing to put behind it: "showing on a plain dark
// backdrop") or says where it is.
export const exampleStepsAside = (subject) => !cleanValue(subject) || namesPlace(subject);

// The two values as one: "a red fox, on a plain cream backdrop".
export function joinBackground(subject, background) {
  const s = cleanValue(subject);
  const b = cleanValue(background);
  if (!b) return s;
  return s ? s + ", " + b : b;
}

// What a Run sends for one preset -> its final text. `bg` = this text takes a background (Text to image);
// `bgAuto` = the background is the preset's example AND the subject is the user's own (typed or wired): the example
// subject and the example background always belong together.
export function buildPrompt(template, values, bg, bgAuto) {
  const v = { ...(values && typeof values === "object" ? values : {}) };
  const hasSubject = typeof template === "string" && template.includes("{subject}");
  if (bgAuto && hasSubject && exampleStepsAside(v.subject)) v.background = "";
  if (bg && hasSubject && !template.includes("{background}")) {
    if (cleanValue(v.background)) v.subject = joinBackground(v.subject, v.background);
  }
  return buildText(template, v);
}

// An example subject that ends in its own backdrop ("a brass key, on a plain dark backdrop") is two values: the
// subject and the background. Joined again they are the same text, so the tested words and the cards stay valid.
// Only that exact ending: a place inside the subject ("on a rock, full body") is never cut.
const SPLIT_RE = /^(.+), ((?:on|against|in) (?!the )[^,.;:!?]*(?:backdrop|background))$/i;
export function splitBackdrop(text) {
  const m = typeof text === "string" ? SPLIT_RE.exec(text) : null;
  return m ? [m[1], m[2]] : [typeof text === "string" ? text : "", ""];
}
