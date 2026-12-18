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
// and snapshots saved before the box existed all take it. EMPTY adds nothing, except EMPTY_BG below.
// A template that has its own {background} word gets the value there instead.
const WS = "[ \\t\\n\\r]+";
const PREPS = "in|on|at|under|inside|against|near|by|beside|through|across|over|above|outside|behind|along|around|among"
  + "|into|within|beneath|between|before|crossing|amid|amidst";
const PLACES = "background|backdrop|paper|street|highway|road|alley|sidewalk|city|town|village|market|square|park|garden|yard"
  + "|courtyard|field|meadow|lawn|grass|forest|clearing|prairie|savanna|bamboo|woods|wood|jungle|swamp|desert|dunes?|sand|beach|shore|coast|sea|ocean|water"
  + "|lake|pond|river|stream|waterfall|harbou?r|pier|bridge|island|cliff|mountain|mountainside|hill|hillside|valley|canyon"
  + "|cave|snow|ice|rain|fog|mist|storm|sky|clouds?|outer space|deep space|moon|stars|sunset|sunrise|dusk|dawn|night|room|bedroom|kitchen"
  + "|bathroom|office|studio|workshop|garage|library|school|classroom|cafe|bar|restaurant|shop|store|museum|gallery|church"
  + "|temple|castle|palace|house|home|barn|farm|tower|station|train|stage|stadium|arena|gym|rooftop|balcony|porch|window|ballroom|hallway|airport|mars|arctic"
  + "|windowsill|doorway|wall|floor|table|desk|shelf|bench|pedestal|ruins|battlefield|landscape|scene|environment|setting|surroundings"
  + "|countryside|orchard|vineyard|greenhouse|pool|bay|lagoon|reef|tunnel|corridor|lobby|hotel|hospital"
  + "|factory|warehouse|laboratory|lab|theat(?:er|re)|circus|carnival|diner|pub|bakery|attic|basement"
  + "|cellar|cabin|cottage|tent|campsite|playground|zoo|aquarium|spaceship|planet|crater|volcano|glacier"
  + "|iceberg|trail|path|railway|subway|platform|dock|deck|horizon|wilderness|marsh|moor|plaza|avenue"
  + "|lane|downtown|suburbs?|waves|canal|doorstep|stairway|trees?|flowers|mushrooms|bushes|ferns|reeds"
  + "|cathedral|monastery|chapel|dungeon|cockpit|bathtub|cage|treehouse|fireplace|campfire|car|boat|nature|wild|slope"
  + "|mountaintop|wild west|old west|waters|concert|party|bus stop|sofa|couch|bed|armchair|chair|throne|café|cafÉ"
  + "|new york|london|paris|rome|venice|tokyo|berlin|barcelona|amsterdam";
const SCENES = "landscape|cityscape|seascape|skyline|scenery|coastline|village|city|town|street|forest|jungle|valley|beach"
  + "|harbou?r|meadow|garden|mountain|mountains|waterfall|canyon|desert|river|lake|island"
  + "|living room|room|bedroom|kitchen|bathroom|cafe|library|classroom|office|workshop|interior|market"
  + "|square|park|field|road|highway|alley|courtyard|farm|swamp|cave|ruins|battlefield|sunset|sunrise"
  + "|panorama|sea|ocean|coast|shore|bay|pond|glacier|volcano|dunes|countryside|scene|hallway|corridor|pool";
const WORDS = "(?:[^ \\t\\n\\r,.;:!?]+" + WS + "){0,4}";
// "in a forest green coat" is clothes, not a place
const COLORS = "green|blue|white|black|red|yellow|orange|pink|purple|violet|brown|grey|gray|gold|silver|beige|cream"
  + "|teal|turquoise|dark|light|pale|deep|bright|style|styled|wool|leather|denim|silk|cotton|linen|knit"
  + "|knitted|velvet";
const CLOTHES = "coat|raincoat|jacket|dress|suit|tuxedo|hat|shirt|t-shirt|blouse|hoodie|sweater|pullover|cardigan"
  + "|vest|boots|shoes|sneakers|trousers|pants|jeans|skirt|gown|robe|cloak|scarf|gloves|uniform|outfit"
  + "|costume|overalls|pajamas|pyjamas|shorts|armou?r|helmet|apron";
const WORN = "(?!" + WS + "(?:(?:" + COLORS + ")" + WS + "){0,3}(?:" + CLOTHES + ")s?(?![a-z]))";
// "in space" on its own only: "in view with space around it" is not a place
const PLACE_RE = new RegExp("(?:^|[^a-z])(?:(?:" + PREPS + ")" + WS + WORDS + "(?:" + PLACES + ")s?|in" + WS
  + "space|(?:white|black|empty) space|underwater|outdoors|indoors)(?![a-z])" + WORN, "i");
// A name with a capital letter after in / at / near: "in Paris", "at the Eiffel Tower" (not "in Victorian dress")
const NAMED_RE = new RegExp("(?:^|[^A-Za-z])(?:[Ii]n|[Aa]t|[Nn]ear)" + WS + "(?:the" + WS + ")?[A-Z][a-z]+(?![A-Za-z])(?!" + WS
  + "(?:[a-z]+" + WS + "){0,2}(?:" + CLOTHES + "|style|fashion)s?(?![a-z]))");
const SCENE_RE = new RegExp("^" + WORDS + "(?:" + SCENES + ")s?(?:$|[,.;]|" + WS
  + "(?:with|at|in|under|by|on|of|and|from|during|near|after|before|covered|full|seen)(?![a-z]))", "i");

// True when the subject already says where it is ("a wolf on a snowy mountain", "a village by the sea"): the
// EXAMPLE background of a preset then stands down and no words are added for an empty box. A background the user typed or wired is
// always used. When in doubt it is a place (= nothing is added).
export function namesPlace(subject) {
  const s = cleanValue(subject);
  return PLACE_RE.test(s) || SCENE_RE.test(s) || NAMED_RE.test(s);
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

// An EMPTY box and a subject that names no place: the template says which words come in (the user + tests on Ideogram
// and Klein, 12-17). Without any, the models paint strokes or a fake transparency pattern to fill the picture. Graphic
// styles end in "The background fills the whole picture ...", photo looks and atmospheric styles in "The scene fills
// the whole picture ...". Sculpture, edits and older texts have neither sentence: nothing is added there.
export const EMPTY_BG = [
  ["The background fills", "large in the picture, on a plain one-color background"],
  ["The scene fills", "in an environment that fits the subject and the mood"],
];
// A style can carry its OWN fallback background (`ground`, 12-18: "on a soft cream-to-turquoise gradient background"):
// its originals have a gradient / coloured / textured ground, so the plain one-color words were wrong for it. It replaces
// only the plain words of "The background fills"; "The scene fills" keeps its place words (a ground there would fight
// the environment the sentence asks for). The style words themselves never hold a background (the user's rule).
export const GROUND_LEAD = "large in the picture, ";
export const MAX_GROUND = 300;
// -> those words, or "" when none are needed. A template with its own {background} has its own words around it ("on
// {background}"): an empty box drops them, nothing is added. No Latin letter at all (Chinese, Cyrillic): the place words cannot be read
// there, so nothing is added.
export function emptyBackground(template, subject, background, ground = "") {
  if (typeof template !== "string" || !template.includes("{subject}") || template.includes("{background}") || cleanValue(background)) return "";
  if (!/[A-Za-z]/.test(cleanValue(subject)) || namesPlace(subject)) return "";
  const hit = EMPTY_BG.find(([sentence]) => template.includes(sentence));
  if (!hit) return "";
  const g = typeof ground === "string" ? cleanValue(ground.slice(0, MAX_GROUND)) : "";
  return g && hit === EMPTY_BG[0] ? GROUND_LEAD + g : hit[1];
}

// What a Run sends for one preset -> its final text. `bg` = this text takes a background (Text to image);
// `bgAuto` = the background is the preset's example AND the subject is the user's own (typed or wired): the example
// subject and the example background always belong together. `noFill` = the face with a WIRED subject: it cannot know
// if that text names a place, so it adds nothing. `ground` = the style's own fallback background (above).
export function buildPrompt(template, values, bg, bgAuto, noFill = false, ground = "") {
  const v = { ...(values && typeof values === "object" ? values : {}) };
  const hasSubject = typeof template === "string" && template.includes("{subject}");
  if (bgAuto && hasSubject && exampleStepsAside(v.subject)) v.background = "";
  if (bg && !noFill) v.background = cleanValue(v.background) || emptyBackground(template, v.subject, v.background, ground);
  if (bg && hasSubject && !template.includes("{background}")) {
    if (cleanValue(v.background)) v.subject = joinBackground(v.subject, v.background);
  }
  return buildText(template, v);
}

// ---- Mix with (12-17): a second style in the same prompt ---------------------------------------------------------
// THE ONE PLACE FOR THE WORDING: the whole sentence. {style_b} may stand anywhere: between the first style and the
// subject, after the subject, or after the ending. {rest} = what the first style's text says after the subject, with its
// own punctuation (". The background fills ..."). The browser sends the finished template and the second style as the value
// of {style_b}; Python only fills the words, so it needs no copy. The subject, the ending and the rule for an empty
// Background box stay the first style's.
export const MIX_FROM = "{style}, showing {subject}";
export const MIX_TO = "{style}, with the colors and mood of {style_b}, showing {subject}{rest}";
export const canMix = (template, style) => typeof template === "string" && template.includes(MIX_FROM)
  && !template.includes("{style_b}") && !!cleanValue(style);
export function mixTemplate(template, to = MIX_TO) {
  const i = template.indexOf(MIX_FROM);
  let rest = template.slice(i + MIX_FROM.length).trimEnd();
  if (!to.endsWith("{rest}") && !/[.!?]$/.test(rest)) rest += ".";   // words follow the ending: it must be a sentence
  return template.slice(0, i) + to.replace("{rest}", () => rest);
}
// The second style sits inside a sentence: "A linocut ..." -> "a linocut ..."
export const secondStyle = (style) => cleanValue(style).replace(/^(?:A|An|The) /, (m) => m.toLowerCase());
// The second style's words exactly as they stand in the finished prompt (the preview shows them in orange)
export function mixPart(style, to = MIX_TO) {
  const seg = to.split(/{style}|{subject}|{rest}/).find((s) => s.includes("{style_b}")) || "{style_b}";
  const words = seg.replace(/^[ ,.;]+/, "").replace(/,? showing $/, "").replace(/[ ,]+$/, "");
  return buildText("x " + words, { style_b: secondStyle(style) }).slice(2);
}

// An example subject that ends in its own backdrop ("a brass key, on a plain dark backdrop") is two values: the
// subject and the background. Joined again they are the same text, so the tested words and the cards stay valid.
// Only that exact ending: a place inside the subject ("on a rock, full body") is never cut.
const SPLIT_RE = /^(.+), ((?:on|against|in) (?!the )[^,.;:!?]*(?:backdrop|background))$/i;
export function splitBackdrop(text) {
  const m = typeof text === "string" ? SPLIT_RE.exec(text) : null;
  return m ? [m[1], m[2]] : [typeof text === "string" ? text : "", ""];
}
