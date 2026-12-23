// Prompt Presets Pixaroma: ready-made prompts you PICK (art styles, photo looks, edit prompts), with a
// picture each, a gallery and your own presets. Design: output/claude_output/prompt_presets_2026-12/DESIGN.md.
// Patterns: .claude/patterns/prompt-presets.md.
import { app } from "../../../scripts/app.js";
import {
  applyAdaptiveCanvasOnly, installCanvasZoomPassthrough, installNodeAccent, registerNodeAccent,
  registerNodeHelp, notifyGraphChanged, isVueNodes,
} from "../shared/index.mjs";
import { isGraphLoading } from "../shared/graph_loading.mjs";
import { capComputeSizeInNodes2, growToCoreMinHeight } from "../shared/core_min_size.mjs";
import { followSpellcheck } from "../shared/spellcheck.mjs";
import { passComfyShortcut } from "../shared/text_shortcuts.mjs";
import { labelFromNodeTitle } from "../shared/widget_label.mjs";
import {
  loadLibrary, onLibraryChange, categories, presetsOf, findPreset, catLabel, pictureUrl, worksOn, weakOn, testedTip, worksOnBoth,
  toggleFavorite, pushRecent, templateFor, toast, FAV, RECENT, ALL, favorites, recent, MAX_RUN, lib, foldText, isListCat,
} from "./store.mjs";
import {
  readState, writeState, makeSnap, currentSnap, isOutdated, effectiveMode, boxesFor, previewText,
  allRunList, runItems, runMode, bgStandsDown, emptyBgWords, mixState, mixable, secondFits, keepSnap, isMixOutdated,
  mixSnap, mixRandom, mixCatName, secondPool, drawSecond,
} from "./state.mjs";
import { mixPart, canMix, GROUND_LEAD, EMPTY_BG } from "./build.mjs";
import { injectCSS, buildFace, flash, WIDGET_MIN_H, PASTE_SVG } from "./face.mjs";
import { onTextSizeChange } from "../shared/text_size.mjs";
import { openPopup, closePopup, isPopupOpenFor } from "./popup.mjs";
import { openGallery } from "./gallery.mjs";
import { PROMPT_PRESETS_HELP } from "./help.mjs";

const CLASS = "PixaromaPromptPresets";
const MIN_W = 360;
const DEFAULT_W = 400;
// A fresh node is taller than the smallest one by the Background box and the Mix row (12-17), so it still shows the
// whole prompt.
// WIDGET_MIN_H stayed as it was: a workflow saved before the box opens at its own size.
const DEFAULT_H = 458;

registerNodeHelp(CLASS, PROMPT_PRESETS_HELP);
registerNodeAccent(CLASS, { title: "Prompt Presets" });

// The two boxes a wire can fill, and what the face says in their place
const WIRE_LABELS = { subject: "(subject from the wire)", background: "(background from the wire)" };
const isWired = (node, name) => !!node?.inputs?.find((i) => i?.name === name && i.link != null);
// { subject: "(subject from the wire)" } for the wired ones; null when nothing is wired
function wiredBoxes(node) {
  const out = {};
  for (const k of Object.keys(WIRE_LABELS)) if (isWired(node, k)) out[k] = WIRE_LABELS[k];
  return Object.keys(out).length ? out : null;
}

function commit(node, st, { notify = true } = {}) {
  writeState(node, keepSnap(st));
  render(node);
  if (notify) notifyGraphChanged();
}

export function selectPreset(node, p, { keepCat = false, noRecent = false, fromCat = null } = {}) {
  if (!p) return;
  const st = readState(node);
  st.id = p.id;
  const inList = presetsOf(st.cat).some((x) => x.id === p.id);
  // A list that is not a category (All presets, Favorites, Recent) is kept while the pick is in it
  if (!keepCat || !inList) st.cat = inList && (st.cat === ALL || st.cat === FAV || st.cat === RECENT || isListCat(st.cat)) ? st.cat : p.cat;
  // picked in the gallery's Pixa Favorites (a list category, 12-18): the node shows that list, the preset keeps its id
  if (!keepCat && fromCat && fromCat !== st.cat && isListCat(fromCat) && presetsOf(fromCat).some((x) => x.id === p.id)) st.cat = fromCat;
  st.snap = makeSnap(p);
  if (!noRecent) pushRecent(p.id);
  commit(node, st);
}

function step(node, dir) {
  const st = readState(node);
  const list = presetsOf(st.cat);
  if (!list.length) return;
  let i = list.findIndex((p) => p.id === st.id);
  i = i < 0 ? 0 : (i + dir + list.length) % list.length;
  // Inside Recent a pick must not re-order the list it walks, or the arrows only flip between two
  selectPreset(node, list[i], { keepCat: true, noRecent: st.cat === RECENT });
}

function randomPick(st, avoidId) {
  const list = allRunList(st);
  if (!list.length) return null;
  let pool = list;
  // never the second style itself (while mixing counts; with the dice it is drawn again anyway), then not the last pick again
  for (const id of [runMode(st) === "t2i" && secondFits(st) && !mixRandom(st) ? st.mix.id : null, avoidId]) {
    const rest = pool.filter((p) => p.id !== id);
    if (rest.length) pool = rest;
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

// ---- render -------------------------------------------------------------------------------
function render(node) {
  const P = node._pixPP;
  if (!P) return;
  const st = readState(node);
  const wired = wiredBoxes(node);
  const snap = currentSnap(st, !!wired?.background);
  const live = findPreset(st.id);

  P.cat.querySelector(".pix-presets-combo-l").textContent = catLabel(st.cat) || snap?.catName || "Pick a category";
  P.preset.querySelector(".pix-presets-combo-l").textContent = snap?.name || (lib() && !lib().failed ? "Pick a preset" : "Loading...");
  // Random: a dice in place of the coloured dot says the preset changes on every Run (12-16, the user's plan)
  const rnd = st.run === "random";
  P.preset.querySelector(".pix-presets-dot").className = "pix-presets-dot is-" + (live?.src === "mine" ? "mine" : live?.src === "edited" ? "edited" : "ours");
  P.preset.classList.toggle("is-random", rnd);
  P.preset.title = !snap ? "Preset"
    : rnd ? `Picked at random on every Run, from ${catLabel(st.cat) || snap.catName}. The last pick: ${snap.name}\nClick to pick another; "This one" keeps the last pick`
    : `${snap.name} (${snap.catName})\nClick to pick another; type to search every category`;

  const em = effectiveMode(snap, st.mode);
  P.bT2i.disabled = !snap?.tpl?.t2i;
  P.bEdit.disabled = !snap?.tpl?.edit;
  P.bT2i.classList.toggle("is-sel", em === "t2i" && !!snap?.tpl?.t2i);
  P.bEdit.classList.toggle("is-sel", em === "edit" && !!snap?.tpl?.edit);

  const { on: mix, why: noMix } = mixState(st, snap, em);
  const mixLive = mix && findPreset(mix.id);
  // The dice (12-18): the second style is drawn on every Run from the category of the one picked
  const rndMix = mixRandom(st);
  const pool = rndMix ? secondPool(st) : [];
  const hasOther = (id) => pool.some((q) => q.id !== id);
  const rndOn = rndMix && em === "t2i" && !!snap && canMix(snap.tpl?.t2i, snap.style) && hasOther(snap.id);
  // Random / All: the second style counts for every preset of the list that takes it, also when the one shown does not
  const runList = st.run !== "one" && em === "t2i" && (!st.mix || secondFits(st) || rndMix) ? allRunList(st).slice(0, st.run === "all" ? MAX_RUN : undefined) : [];
  const mixed = runList.filter((p) => (rndMix ? hasOther(p.id) : p.id !== st.mix?.id) && mixable(p)).length;
  renderMix(P, st, snap, mix, noMix, mixed, rndOn, em);

  const url = pictureUrl(live);
  const url2 = url && mixLive ? pictureUrl(mixLive) : "";
  const picKey = url ? url + (url2 ? "\n" + url2 : "") : (live ? "none" : "");
  if (P.picUrl !== picKey) {
    P.picUrl = picKey;
    P.pic.textContent = "";
    if (url) {
      const img = document.createElement("img");
      img.alt = "";
      img.decoding = "async";
      img.src = url;
      img.onerror = () => { if (P.picUrl === picKey) { P.pic.textContent = "No picture yet"; } };
      P.pic.append(img);
      if (url2) P.pic.append(secondPic(url2));
    } else {
      P.pic.textContent = live ? "No picture yet" : "";
    }
  }

  // With the dice the second style changes on every Run: the line speaks for the first one only
  const mixW = rndMix ? null : mix;
  const both = mixW ? worksOnBoth(live, mixLive, em) : null;
  const w = mixW ? both : worksOn(live, em);
  const weak = w || mixW ? "" : weakOn(live, em);
  P.works.textContent = w ? "Works on: " + w : weak ? "Weak on: " + weak : both === "" ? "No model does both well" : (live ? "Not tested yet" : "");
  // One line with an ellipsis; the tooltip has the full model names and the models where it came out weak.
  P.works.title = rndMix && mix ? (testedTip(live, em) || P.works.textContent) + "\nThe first style only: the second one changes on every Run."
    : mixW
    ? "The models that draw both styles well, each tested on its own.\n"
      + [[snap.name, live], [mix.name, mixLive]].map(([n, p]) => n + ": " + (testedTip(p, em).replace("\n", ". ") || "not tested yet")).join("\n")
    : testedTip(live, em) || P.works.textContent;
  P.works.classList.toggle("is-ok", !!w);
  P.best.hidden = !live?.best;
  P.best.textContent = live?.best ? "Best for " + live.best : "";

  P.fav.textContent = live?.fav ? "★" : "☆";
  P.fav.classList.toggle("is-on", !!live?.fav);
  P.fav.title = live?.fav ? "Remove from Favorites" : "Add to Favorites";
  P.fav.disabled = !live;

  const nAll = lib() ? allRunList(st).length : 0;
  const where = catLabel(st.cat) || snap?.catName || "this list";
  // All presets x All would be every preset in one Run (527 > MAX_RUN): greyed there, the tooltip says why
  const inAll = st.cat === ALL;
  // a list bigger than the cap says so on the button (12-18, after the Pixa merge five categories passed 100)
  const capped = nAll > MAX_RUN && !inAll;
  P.rAll.textContent = !nAll || inAll ? "All" : capped ? `All: first ${MAX_RUN} of ${nAll}` : `All ${nAll}`;
  P.rAll.disabled = inAll;
  P.rAll.title = inAll
    ? `Pick a category to run all of it: one Run makes at most ${MAX_RUN} pictures`
    : capped ? `Run on All makes at most ${MAX_RUN} pictures per Run: the first ${MAX_RUN} of the ${nAll} presets of ${where}, one after another`
    : `One Run makes a picture with every preset of ${where}, one after another`;
  P.rOne.title = rnd ? "Keep the last random pick and use it on every Run" : "Every Run uses the preset shown";
  P.rRnd.title = `Each Run picks a random preset from ${where} and keeps it on the node`;
  P.rOne.classList.toggle("is-sel", st.run === "one");
  P.rRnd.classList.toggle("is-sel", st.run === "random");
  P.rAll.classList.toggle("is-sel", st.run === "all");

  const old1 = st.run === "one" && isOutdated(st);
  const old2 = !!st.mix && !rndMix && (!!mix || mixed > 0) && isMixOutdated(st);   // the dice always draws the live presets
  P.upd.hidden = !old1 && !old2;
  P.updT.textContent = old1 && old2 ? "Both styles have a newer version." : old2 ? "The second style has a newer version." : "This preset has a newer version.";

  // after the lines above it ("Best for", the update bar): the boxes grow into the room that is left
  renderFields(node, st, snap, em, wired);

  let text = previewText(st, wired);
  // Random / All / the dice say what a Run does: that note is painted green above the prompt (12-19, the user could
  // not tell where the prompt starts). Only on the face: Copy and the outputs build their own text.
  let note = "";
  P.pv.classList.remove("is-warn");
  // Which style is fixed and which is random, in words (12-18: the user could not tell what Random does to the second)
  const second = !st.mix ? "" : rndMix ? "a random style from " + mixCatName(st) : st.mix.name;
  if (st.run === "all") {
    // The label on a line of its own: on one line it wrapped and left "pick:" alone (the user, 12-15)
    note = `Runs ${nAll > MAX_RUN ? `the first ${MAX_RUN} of the ${nAll}` : `all ${nAll}`} presets of ${catLabel(st.cat)}, ${st.mix && mixed ? `${mixed === runList.length ? "each" : mixed + " of them"} mixed with ${second}${rndMix ? "" : " (the same for all)"}, ` : ""}one picture each.`
      + (nAll > MAX_RUN ? ` One Run makes at most ${MAX_RUN} pictures.` : "") + (rndMix && mixed ? "\nPrompt of the preset shown (each picture uses its own; the second style is drawn on each Run):" : "\nPrompt of the preset shown (each picture uses its own):");
    // NOT "the first picture": the text is the SHOWN preset's, and All runs the list A-Z, so the first picture was
    // another preset (EP48 bug hunt 12-19: 1950s Diner came first, the face showed Glossy Cartoon Nature). #62
  } else if (st.run === "random") {
    note = "Each Run picks a random preset from " + where + (st.mix && mixed ? ", mixed with " + second + (rndMix ? "" : " (the same every Run)") : "") + ".\nPrompt of the last Run:";
  } else if (rndOn) {
    note = `Every Run uses ${snap.name}, mixed with ${second}.\nPrompt of the last Run:`;
  }
  if (!snap) { note = ""; text = lib()?.failed ? "The presets could not be loaded. Trying again..." : lib() ? "Pick a preset." : "Loading the presets..."; P.pv.classList.add("is-warn"); }
  setPreview(P.pv, text || "", mix, note);
}

// The second style's row. A second style that does not count right now (Edit mode, a preset that cannot be mixed) stays
// on the node, greyed, with the reason in words. `mixed` = how many presets of a Random / All list take it.
const MIX_EDIT_TIP = "Mix with works in Text to image. Edit uses one style.";
function renderMix(P, st, snap, mix, why, mixed, rndOn, em) {
  const has = !!st.mix;
  const rnd = mixRandom(st);
  // Edit mode never mixes (the edit texts have no place for a second style): the whole row greys out and takes no
  // clicks, and the second style stays on the node for Text to image (12-19, the user's call)
  const edit = !!snap && em === "edit";
  if (!has && mixed) why = "";
  // the dice draws another second style than the first one, so "the same style twice" does not stop it
  if (rnd && (rndOn || why === "Both styles are the same")) why = "";
  const used = rnd ? rndOn || mixed > 0 : !!mix || mixed > 0;
  P.mixAdd.hidden = has;
  P.mix.hidden = !has;
  if (!has) {
    P.mixAdd.disabled = !snap || !!why;
    P.mixAdd.textContent = why || "+ Mix with a second style";
    P.mixAdd.title = !why ? "Mix two styles in one picture: this one draws, the second gives the colors and the mood"
      : why === "This preset cannot be mixed" ? "Its text has its own sentence around the style, with no place for a second one"
      : edit ? MIX_EDIT_TIP : why;
    return;
  }
  P.mix.classList.toggle("is-off", !used);
  P.mix.classList.toggle("is-edit", edit);
  P.mix.title = edit ? MIX_EDIT_TIP : "";
  P.mixSel.tabIndex = edit ? -1 : 0;
  P.mixSel.setAttribute("aria-disabled", String(edit));
  P.mixDice.disabled = edit;
  P.mixX.disabled = edit;
  const cat = mixCatName(st);
  // The dice: the row says "Random from <category>" with a dice where the dot is, like the preset row in Run: Random
  P.mixSel.querySelector(".pix-presets-combo-l").textContent = (rnd ? "Random from " + cat : st.mix.name) + (used ? "" : " (not used)");
  P.mixSel.classList.toggle("is-random", rnd);
  const src = findPreset(st.mix.id)?.src;
  P.mixSel.querySelector(".pix-presets-dot").className = "pix-presets-dot is-" + (src === "mine" || src === "edited" ? src : "ours");
  P.mixSel.title = rnd
    ? `A random style from ${cat} gives the colors and the mood, a new one on every Run. The last pick: ${st.mix.name}`
      + (used ? "" : `\n${why}, so it is not used now`) + "\nClick to pick a style of another category: the dice then draws from that one"
    : (mix ? `${st.mix.name} (${st.mix.catName}) gives the colors and the mood`
      : used ? `${st.mix.name} gives the colors and the mood to the others in the list. ${why}: the preset shown runs without it`
      : `${why}, so ${st.mix.name} is not used now`)
      + "\nClick to pick another";
  P.mixDice.classList.toggle("is-sel", rnd);
  P.mixDice.setAttribute("aria-pressed", String(rnd));
  P.mixDice.title = rnd ? `On: a random second style from ${cat} on every Run.\nClick to keep ${st.mix.name} instead` : "Pick a random second style on every Run";
  P.mixSwap.disabled = !mix || rnd || edit;
  P.mixSwap.title = rnd ? "Turn the dice off to swap the two styles" : "Swap the two styles: the first one draws, the second gives colors and mood";
}

function secondPic(url) {
  const img = document.createElement("img");
  img.className = "is-second";
  img.alt = "";
  img.decoding = "async";
  img.src = url;
  img.onerror = () => img.remove();   // the first style's picture is whole again
  return img;
}

// The second style in the text a node shows now, or null
const mixNow = (node, st) => {
  const snap = currentSnap(st, isWired(node, "background"));
  return mixState(st, snap, effectiveMode(snap, st.mode)).on;
};

function renderFields(node, st, snap, mode, wired) {
  const P = node._pixPP;
  const tpl = snap?.tpl?.[mode] || "";
  const boxes = boxesFor(tpl, snap?.fdefs, mode);
  const sig = boxes.map((b) => b.key + ":" + b.label + (wired?.[b.key] ? ":wired" : "")).join("|");
  if (P.fieldSig !== sig) {
    P.fieldSig = sig;
    P.fields.textContent = "";
    // Subject + Background (or one box): 2 lines each, the buttons under the name
    P.fields.classList.toggle("is-big", boxes.length === 1 || (boxes.length === 2 && boxes.every((b) => WIRE_LABELS[b.key])));
    P.inputs = new Map();
    for (const b of boxes) {
      const row = document.createElement("div");
      row.className = "pix-presets-field";
      const lab = document.createElement("label");
      lab.className = "pix-presets-flabel";
      lab.textContent = b.label;
      lab.title = b.label;
      // A one-line textarea that opens to several lines while you type in it (12-15: a long subject was hard to
      // read and select in a one-line box). Newlines are turned into spaces: a box is one line of the prompt.
      const cell = document.createElement("div");
      cell.className = "pix-presets-fcell";
      const inp = document.createElement("textarea");
      inp.className = "pix-presets-finput";
      inp.rows = 1;
      inp.setAttribute("aria-label", b.label);
      followSpellcheck(inp);
      cell.append(inp);
      const btns = document.createElement("div");
      btns.className = "pix-presets-fbtns";
      const paste = fieldBtn(PASTE_SVG, "Replace the text with what you copied", "Paste into " + b.label, true, "is-paste");
      const clear = fieldBtn("×", b.key === "background" ? "Empty the box: no background in the prompt" : "Empty the box and type your own", "Clear " + b.label, false, "is-clear");
      const rst = fieldBtn("↺", "Back to the example text", "Back to the example text for " + b.label);
      btns.append(paste, clear, rst);
      row.append(lab, cell, btns);
      P.fields.append(row);
      P.inputs.set(b.key, { inp, rst, def: b.def });
      const setVal = (v) => {
        const s = readState(node);
        s.fields[b.key] = v;
        commit(node, s);
      };
      // Line breaks are kept (the user 12-15: Alt+Enter to write a long subject in parts); they reach the prompt
      // as they are, the same as a wired subject's (the builders keep them, so the JS / Python parity is untouched).
      inp.addEventListener("input", () => {
        const s = readState(node);
        s.fields[b.key] = inp.value;
        writeState(node, keepSnap(s));
        // greyed, never removed: a button that comes and goes made the box change width while you typed
        rst.disabled = inp.value === P.inputs.get(b.key)?.def;
        if (b.key === "subject" || b.key === "background") showBackground(node, s);
        // with the dice, Random or All the preview has its green note ("Every Run uses ...", "Runs all ..."): render
        // builds it (the box in focus is kept). Random / All waited for the blur before (EP48 bug hunt 12-19, olga).
        if (s.run === "one" && !mixRandom(s)) setPreview(P.pv, previewText(s, wiredBoxes(node)), mixNow(node, s));
        else render(node);
        fitOpen(inp);
      });
      inp.addEventListener("focus", () => { inp.classList.add("is-open"); fitOpen(inp); });
      inp.addEventListener("blur", () => {
        inp.classList.remove("is-open");
        inp.style.height = inp.style.left = inp.style.width = "";
        inp.scrollTop = 0;
        inp.scrollLeft = 0;
        fitRest(node);
      });
      inp.addEventListener("change", () => { notifyGraphChanged(); render(node); });
      inp.addEventListener("keydown", (e) => {
        // Ctrl+Up / Down = ComfyUI's word weight: it needs the selection, so the box keeps the focus for it
        const weight = e.key === "ArrowUp" || e.key === "ArrowDown";
        if (passComfyShortcut(e, inp, { blur: !weight, arrows: true })) return;
        e.stopPropagation();
        if (e.key !== "Enter") return;
        e.preventDefault();
        if (!e.altKey && !e.shiftKey) { inp.blur(); return; }
        // Alt+Enter / Shift+Enter: a new line. insertText keeps the box's own Ctrl+Z and fires "input".
        if (!document.execCommand?.("insertText", false, "\n")) {
          inp.setRangeText("\n", inp.selectionStart, inp.selectionEnd, "end");
          inp.dispatchEvent(new Event("input", { bubbles: true }));
        }
      });
      paste.addEventListener("click", async () => {
        try {
          if (!navigator.clipboard?.readText) throw new Error("no clipboard");
          const txt = (await navigator.clipboard.readText()).replace(/\r\n?/g, "\n").trim();
          // empty = an empty clipboard OR a picture on it: never wipe the box for that (UI#2)
          if (!txt) { toast("There is no text to paste.", "info"); return; }
          setVal(txt);
          flash(paste);
        } catch (_e) {
          inp.focus();
          toast("The browser did not allow reading the clipboard. Click in the box and press Ctrl+V.", "warn");
        }
      });
      clear.addEventListener("click", () => { setVal(""); node._pixPP?.inputs.get(b.key)?.inp.focus(); });
      rst.addEventListener("click", () => {
        const s = readState(node);
        delete s.fields[b.key];
        commit(node, s);
      });
      if (wired?.[b.key]) {
        inp.disabled = paste.disabled = clear.disabled = true;
        inp.classList.add("is-wired");
        lab.title = inp.title = `The ${b.key} comes from the wire`;
      }
    }
  }
  for (const b of boxes) {
    const ref = P.inputs.get(b.key);
    if (!ref) continue;
    ref.def = b.def;
    const own = typeof st.fields[b.key] === "string";
    const val = wired?.[b.key] || (own ? st.fields[b.key] : b.def);
    if (document.activeElement !== ref.inp && ref.inp.value !== val) ref.inp.value = val;
    // an emptied Background never shows the example in grey: it looked as if it were still used
    ref.inp.placeholder = b.key === "background" ? (own || !b.def ? bgHint(node, st) : b.def) : b.def || b.label;
    ref.rst.disabled = !!wired?.[b.key] || !own || st.fields[b.key] === b.def;
  }
  showBackground(node, st);
  fitRest(node);
}

const BG_HINT = "optional: a place, or a plain color";
// Empty is not always nothing: say what this preset adds for a subject that names no place
const bgHint = (node, st) => {
  const words = emptyBgWords(st, isWired(node, "background"), isWired(node, "subject"));
  // the plain words exactly: a style's own ground may start "on a plain ..." too (review 12-18)
  return !words ? BG_HINT : words === EMPTY_BG[0][1] ? "empty: a plain background"
    : words.startsWith(GROUND_LEAD) ? "empty: " + words.slice(GROUND_LEAD.length) : "empty: a place that fits the mood";
};

// The preset's example background steps aside while your own subject says where it is ("a wolf on a snowy
// mountain"): the box shows empty and says why, and the prompt goes without it. Anything YOU put in the box stays.
function showBackground(node, st) {
  const P = node._pixPP;
  const ref = P?.inputs?.get("background");
  if (!ref || ref.inp.disabled) return;
  if (!ref.def || typeof st.fields.background === "string") { ref.inp.placeholder = bgHint(node, st); return; }
  if (document.activeElement === ref.inp) return;
  const down = P.inputs.has("subject") && !isWired(node, "subject") && bgStandsDown(st, currentSnap(st, isWired(node, "background"))?.fdefs);
  const val = down ? "" : ref.def;
  if (ref.inp.value !== val) ref.inp.value = val;
  ref.inp.placeholder = !down ? ref.def : st.fields.subject.trim() ? "not needed: your subject says where it is" : BG_HINT;
}

function fieldBtn(content, title, aria, svg = false, cls = "") {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "pix-presets-freset" + (cls ? " " + cls : "");
  if (svg) b.innerHTML = content; else b.textContent = content;
  b.title = title;
  b.setAttribute("aria-label", aria);
  return b;
}

// One line of a box in px (14 at ComfyUI's normal text size, taller with a bigger one) + 8 = its padding and border.
const lineOf = (inp) => parseFloat(getComputedStyle(inp).lineHeight) || 14;
const PAD = 8;

// The open box shows all its lines, up to 5 (then it scrolls); one read, one write. Never past the end of the face,
// which cuts what is below it (the last lines could not be read there).
// Small boxes: it also widens to the LEFT over its label (layout px: offsets are not touched by the canvas
// zoom), so the buttons on its right stay usable while you type. A big box is already full width and its buttons
// sit under its name on the left, so it only grows down (widening would cover them).
function fitOpen(inp) {
  if (!inp.classList.contains("is-open")) return;
  const cell = inp.parentElement;
  const grid = inp.closest(".pix-presets-fields");
  const one = !!grid?.classList.contains("is-big");
  const dx = !one && grid && cell ? cell.offsetLeft - grid.offsetLeft : 0;
  inp.style.left = dx ? -dx + "px" : "";
  inp.style.width = dx ? `calc(100% + ${dx}px)` : "";
  const line = lineOf(inp);
  const base = Math.max(one ? REST_MIN : 14 + PAD, cell?.offsetHeight || 0);   // never smaller than it was at rest
  const lines = one ? 8 : 5;   // a big box opens over what is below it, which has room for 8 lines
  const root = inp.closest(".pix-presets-root");
  const room = cell && cell.offsetParent === root ? root.offsetHeight - cell.offsetTop - 1 : Infinity;
  inp.style.height = base + "px";
  inp.style.height = Math.max(base, Math.min(inp.scrollHeight + 2, lines * line + PAD, room)) + "px";
}

// At rest: a BIG box (Subject, Background) grows with its text, 2 to 4 lines (lineOf each + 8), and the preview below
// gives up the room, down to PREV_MIN (the face never grows, UI#39); Subject takes the room first. Any box holding
// more than it shows gets the "..." mark (is-more). DOM style only, nothing saved. Not laid out yet (a fresh face, a
// zoomed-out Nodes 2.0 canvas) = leave it: the root's ResizeObserver runs it again once it has a size.
// With a bigger text size (ComfyUI's, or this node's) the lines get taller, first of all up to what the face has room
// for (the cap): in Nodes 2.0 boxes taller than that would make the node grow, on the load path too (VC#18).
const REST_MIN = 2 * 14 + PAD;
const REST_LINES = 4;
const PREV_MIN = 57;   // 3 lines of the finished prompt
const PREV_LOW = 28;   // its CSS min-height
function fitRest(node) {
  const P = node?._pixPP;
  const grid = P?.fields;
  if (!grid || !P.inputs || grid.offsetWidth < 100) return;
  const big = grid.classList.contains("is-big");
  const refs = [...P.inputs.values()].filter((r) => !r.inp.classList.contains("is-open"));
  // App mode lays the face out in flow (the preview shows all its text), so there is always room there
  const inFlow = !!P.root.closest('[data-testid="app-mode-widget-item"]');
  const low = big ? REST_MIN : 14 + PAD;
  for (const { inp } of refs) inp.parentElement.style.height = low + "px";
  // the box you are typing in keeps its place (the rows below it would jump): what it has over `low` is room too
  const open = [...P.inputs.values()].filter((r) => !refs.includes(r)).reduce((h, r) => h + r.inp.parentElement.offsetHeight - low, 0);
  const spare = inFlow ? 1e6 : Math.max(0, P.pv.offsetHeight + open - PREV_LOW);
  grid.style.setProperty("--pix-presets-cap", low + Math.floor(spare / Math.max(1, P.inputs.size)) - PAD + "px");
  if (!big) {
    for (const { inp } of refs) {
      inp.parentElement.style.height = "";
      inp.parentElement.classList.toggle("is-more", inp.value.includes("\n") || inp.scrollWidth > inp.clientWidth + 1);
    }
    return;
  }
  if (!refs.length) return;
  const line = lineOf(refs[0].inp);
  const tall = (n) => Math.max(REST_MIN, Math.ceil(n * line) + PAD);   // whole lines only: never half a line at the end
  const boxes = refs.map(({ inp }) => {
    inp.style.height = "0";   // so scrollHeight is the text alone
    const lines = Math.max(1, Math.round((inp.scrollHeight - PAD + 2) / line));
    inp.style.height = "";
    inp.parentElement.style.height = tall(1) + "px";
    return { cell: inp.parentElement, lines, n: 1 };
  });
  let room = inFlow ? 1e6 : Math.max(0, P.pv.offsetHeight - PREV_MIN);
  // two lines for each box first, then Subject takes the room before Background
  for (const most of [2, REST_LINES]) {
    for (const b of boxes) {
      while (b.n < Math.min(b.lines, most) && tall(b.n + 1) - tall(b.n) <= room) { room -= tall(b.n + 1) - tall(b.n); b.n++; }
    }
  }
  for (const b of boxes) {
    b.cell.style.height = tall(b.n) + "px";
    b.cell.style.setProperty("--pix-presets-rest", Math.max(0, tall(b.n) - Math.ceil(b.n * line) - PAD) + "px");
    b.cell.classList.toggle("is-more", b.lines > b.n);
  }
}

// The prompt text, with what a wire brings ("(subject from the wire)") and the second style in the accent colour. Text nodes only, never
// HTML.
const WIRE_SPLIT = new RegExp("(" + Object.values(WIRE_LABELS).map((s) => s.replace(/[()]/g, "\\$&")).join("|") + ")");
// `note` = the green explanation above the prompt (Random / All / the dice), "" for none. It ends its own line, so
// the box's text stays "note\nprompt" as before (the tests read it so).
function setPreview(el, text, mix = null, note = "") {
  const part = mix ? mixPart(mix.style) : "";
  const at = part ? text.indexOf(part) : -1;
  const key = note + "\u0000" + text + "\n" + (at < 0 ? "" : at + ":" + part.length);
  if (el._pixKey === key) return;
  el._pixKey = key;
  el.textContent = "";
  if (note) {
    const n = document.createElement("span");
    n.className = "pix-presets-note";
    n.textContent = note + "\n";
    el.append(n);
  }
  if (at < 0) { addWords(el, text); return; }
  addWords(el, text.slice(0, at));
  const s = document.createElement("span");
  s.className = "pix-presets-wired";
  s.textContent = part;
  el.append(s);
  addWords(el, text.slice(at + part.length));
}
function addWords(el, text) {
  text.split(WIRE_SPLIT).forEach((p, i) => {
    if (!p) return;
    if (i % 2) {
      const s = document.createElement("span");
      s.className = "pix-presets-wired";
      s.textContent = p;
      el.append(s);
    } else el.append(p);
  });
}

// ---- dropdowns ------------------------------------------------------------------------------
function openCategoryMenu(node) {
  const st = readState(node);
  openPopup(node._pixPP.cat, {
    current: st.cat,
    items: () => {
      const out = [];
      const nf = favorites().length;
      const nr = recent().length;
      // From where Random picks: every category at once is a list of its own, first (12-16, the user's plan)
      out.push({ id: ALL, label: "All presets", sub: String(presetsOf(ALL).length) });
      out.push({ id: FAV, label: "★ Favorites", sub: String(nf), disabled: !nf });
      out.push({ id: RECENT, label: "Recent", sub: String(nr), disabled: !nr });
      let group = null;
      for (const c of categories()) {
        if (c.group !== group) { group = c.group; out.push({ header: true, label: group }); }
        out.push({ id: c.id, label: c.name, sub: String(presetsOf(c.id).length), dot: c.src === "mine" ? "mine" : null });
      }
      return out;
    },
    onPick: (it) => {
      const s = readState(node);
      s.cat = it.id;
      if (it.id === ALL && s.run === "all") s.run = "one";   // All is greyed in All presets (readState heals it too)
      const list = presetsOf(it.id);
      if (list.length && !list.some((p) => p.id === s.id)) {
        s.id = list[0].id;
        s.snap = makeSnap(list[0]);
      }
      commit(node, s);
    },
  });
}

const dotOf = (p) => (p.src === "mine" ? "mine" : p.src === "edited" ? "edited" : "ours");

// Every category, every word must be found in the name, the words, an old name (aka) or the category. Names that
// START with the query come first, then names that contain it, then the rest (in our order). Accents do not
// matter, on either side ("acuarela" finds "acuarelă", the user 12-15: prompts in other languages).
const fold = foldText;
function searchHits(q) {
  const ql = fold(q).trim();
  const words = ql.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hits = [];
  // a Pixa Favorites member is also in its home category: list it ONCE (EP48 bug hunt 12-19, Semirhaged). The list
  // categories go LAST, so a hit shows its home category; "pixa favorites" still finds them through the list's name.
  const seen = new Set();
  const cats = categories();
  const isList = (c) => Array.isArray(c.members);
  for (const c of [...cats.filter((c) => !isList(c)), ...cats.filter(isList)]) {
    for (const p of presetsOf(c.id)) {
      if (seen.has(p.id)) continue;
      const name = fold(p.name);
      const hay = name + " " + fold((p.style || "") + " " + (p.sub || "") + " " + (p.aka || []).join(" ") + " " + c.name);
      if (!words.every((w) => hay.includes(w))) continue;
      seen.add(p.id);
      const rank = name.startsWith(ql) ? 0 : words.every((w) => name.includes(w)) ? 1 : 2;
      hits.push({ id: p.id, label: p.name, sub: c.name, dot: dotOf(p), p, rank });
    }
  }
  return hits.sort((a, b) => a.rank - b.rank).slice(0, 200);   // a stable sort keeps our order inside a rank
}

function presetItems(cat) {
  const row = (p) => ({ id: p.id, label: (p.fav ? "★ " : "") + p.name, sub: p.sub || "", dot: dotOf(p), p });
  if (cat !== ALL) return presetsOf(cat).map(row);
  // All presets: the same order as the arrows, under a header per category so 500+ names stay findable
  const out = [];
  for (const c of categories()) {
    const list = presetsOf(c.id);
    if (!list.length) continue;
    out.push({ header: true, label: c.name });
    for (const p of list) out.push(row(p));
  }
  return out;
}

function openPresetMenu(node) {
  const st = readState(node);
  openPopup(node._pixPP.preset, {
    current: st.id,
    filter: true,
    placeholder: "Search every category",
    items: (q) => (q ? searchHits(q) : presetItems(st.cat)),
    onPick: (it) => selectPreset(node, it.p, { keepCat: true }),
  });
}

// ---- Mix with ---------------------------------------------------------------------------------------------------
function setMix(node, p) {
  if (!mixable(p)) { toast(`${p.name} cannot be mixed. Pick a style.`, "info"); return false; }
  const s = readState(node);
  if (p.id === s.id) { toast("That is already the first style. Pick another one.", "info"); return false; }
  s.mix = mixSnap(p, mixRandom(s));   // the dice stays on: it now draws from this style's category
  pushRecent(p.id);
  commit(node, s);
  return true;
}

// The same list as the preset's, every category, only what can be mixed
const BROWSE = "__browse";
function openMixMenu(node) {
  const P = node._pixPP;
  const st = readState(node);
  const ok = (it) => it.header || (it.p.id !== st.id && mixable(it.p));
  openPopup(st.mix ? P.mixSel : P.mixAdd, {
    current: st.mix?.id || null,
    filter: true,
    placeholder: "Search the second style",
    items: (q) => {
      if (q) return searchHits(q).filter(ok);
      const list = presetItems(ALL).filter(ok).filter((it, i, a) => !it.header || (a[i + 1] && !a[i + 1].header));
      return [{ id: BROWSE, label: "Browse with pictures..." }, ...list];
    },
    onPick: (it) => {
      if (it.id !== BROWSE) { setMix(node, it.p); return; }
      const first = currentSnap(st);
      openGallery(node, {
        select: (p) => setMix(node, p), cat: st.mix?.cat || ALL, focusId: st.mix?.id || st.id,
        note: `Pick the second style, to mix with ${first?.name || "the first one"}`,
      });
    },
  });
}

function swapMix(node) {
  const s = readState(node);
  const first = s.snap?.id === s.id ? s.snap : makeSnap(findPreset(s.id));
  if (!s.mix || !first || s.mix.rnd) return;   // greyed with the dice on
  const p = s.mix;
  if (!presetsOf(s.cat).some((x) => x.id === p.id)) s.cat = p.cat;
  s.id = p.id;
  s.snap = p;
  s.mix = first;
  commit(node, s);
}

// The search box in the slot band: the list drops down under it while you type in it; a pick jumps to the
// preset's own category (in All presets it stays there: every shown preset is in that list).
function openBandSearch(node) {
  const P = node._pixPP;
  openPopup(P.q, {
    input: P.qi,
    // no "current": the highlight jumped to the current preset when it was among the hits, so Enter re-picked it
    // instead of the first hit (help: "press Enter for the first one")
    current: null,
    items: (q) => searchHits(q),
    onPick: (it) => { P.qi.value = ""; P.qi.blur(); selectPreset(node, it.p); },
  });
}

// ---- big view (improvement 7) ---------------------------------------------------------------
function openBig(node) {
  const st = readState(node);
  const snap = currentSnap(st, isWired(node, "background"));
  if (!snap) return;
  const url = pictureUrl(findPreset(st.id));
  const mix = mixNow(node, st);
  const url2 = url && mix ? pictureUrl(findPreset(mix.id)) : "";
  const name = snap.name + (mix ? " + " + mix.name : "");
  const ov = document.createElement("div");
  ov.className = "pix-presets-big";
  const box = document.createElement("div");
  box.className = "pix-presets-big-in";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", name);
  if (url) {
    const img = document.createElement("img");
    img.className = "pix-presets-big-pic";
    img.alt = name;
    img.src = url;
    if (url2) {
      const two = document.createElement("div");
      two.className = "pix-presets-big-two";
      const b2 = secondPic(url2);
      b2.classList.add("pix-presets-big-pic");
      two.append(img, b2);
      box.append(two);
    } else box.append(img);
  }
  const t = document.createElement("div"); t.className = "pix-presets-big-t"; t.textContent = name;
  const c = document.createElement("div"); c.className = "pix-presets-big-c"; c.textContent = snap.catName + (mix && mix.catName !== snap.catName ? " + " + mix.catName : "");
  const x = document.createElement("div"); x.className = "pix-presets-big-x";
  setPreview(x, previewText(st, wiredBoxes(node)), mix);
  const b = document.createElement("div"); b.className = "pix-presets-big-b";
  const bc = document.createElement("button"); bc.textContent = "Copy";
  const bx = document.createElement("button"); bx.textContent = "Close"; bx.className = "is-primary";
  b.append(bc, bx);
  box.append(t, c, x, b);
  ov.append(box);
  const close = () => { ov.remove(); window.removeEventListener("keydown", onKey, true); };
  const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  ov.addEventListener("pointerdown", (e) => { if (e.target === ov) close(); });
  bx.addEventListener("click", close);
  bc.addEventListener("click", () => copyText(x.textContent, bc));
  window.addEventListener("keydown", onKey, true);
  document.body.append(ov);
  bx.focus();
}

async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    flash(btn, "Copied");
  } catch (_e) {
    toast("The browser did not allow copying. Select the text and press Ctrl+C.", "warn");
  }
}

// ---- events ---------------------------------------------------------------------------------
function wire(node) {
  const P = node._pixPP;
  const key = (el, fn) => el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } });
  P.cat.addEventListener("click", () => openCategoryMenu(node));
  key(P.cat, () => openCategoryMenu(node));
  P.preset.addEventListener("click", () => openPresetMenu(node));
  key(P.preset, () => openPresetMenu(node));
  P.qi.addEventListener("input", () => {
    if (!P.qi.value.trim()) { if (isPopupOpenFor(P.q)) closePopup(); return; }
    if (!isPopupOpenFor(P.q)) openBandSearch(node);
  });
  P.qi.addEventListener("focus", () => { if (P.qi.value.trim() && !isPopupOpenFor(P.q)) openBandSearch(node); });
  P.qi.addEventListener("keydown", (e) => { if (passComfyShortcut(e, P.qi)) return; e.stopPropagation(); });
  P.mixAdd.addEventListener("click", () => openMixMenu(node));
  // a greyed row (Edit mode) takes no clicks: CSS stops the mouse, this the keyboard
  const mixRowOn = () => !P.mix.classList.contains("is-edit");
  P.mixSel.addEventListener("click", () => { if (mixRowOn()) openMixMenu(node); });
  key(P.mixSel, () => { if (mixRowOn()) openMixMenu(node); });
  P.mixSwap.addEventListener("click", () => swapMix(node));
  P.mixDice.addEventListener("click", () => {
    const s = readState(node);
    if (!s.mix) return;
    if (s.mix.rnd) delete s.mix.rnd; else s.mix.rnd = true;
    commit(node, s);
  });
  P.mixX.addEventListener("click", () => { const s = readState(node); delete s.mix; commit(node, s); });
  P.prev.addEventListener("click", () => step(node, -1));
  P.next.addEventListener("click", () => step(node, 1));
  P.pic.addEventListener("click", () => openBig(node));
  const setMode = (m) => { const s = readState(node); if (s.mode !== m) { s.mode = m; commit(node, s); } };
  P.bT2i.addEventListener("click", () => setMode("t2i"));
  P.bEdit.addEventListener("click", () => setMode("edit"));
  const setRun = (r) => { const s = readState(node); if (s.run !== r) { s.run = r; commit(node, s); } };
  P.rOne.addEventListener("click", () => setRun("one"));
  P.rRnd.addEventListener("click", () => setRun("random"));
  P.rAll.addEventListener("click", () => setRun("all"));
  P.fav.addEventListener("click", () => { const s = readState(node); if (findPreset(s.id)) toggleFavorite(s.id); });
  P.copy.addEventListener("click", () => copyText(previewText(readState(node), wiredBoxes(node)), P.copy));
  P.browse.addEventListener("click", () => openGallery(node, { select: (p, from) => selectPreset(node, p, { keepCat: false, fromCat: from }) }));
  P.updUse.addEventListener("click", () => {
    const s = readState(node);
    const p = findPreset(s.id);
    const p2 = s.mix && findPreset(s.mix.id);
    if (p && s.run === "one") s.snap = makeSnap(p);   // Random / All run the live presets: the bar is about the second style
    if (p2) s.mix = mixSnap(p2, mixRandom(s));
    if (p || p2) commit(node, s);
  });
}

// Re-render every node that is in the workflow (root + subgraphs) when the library changes. A walk, not a
// module-level set: a set would keep every Ctrl+C copy (a clone that never gets onRemoved) alive (VC#8).
onLibraryChange(() => {
  for (const n of nodeIndex().values()) if (n._pixPP) render(n);
});

app.registerExtension({
  name: "Pixaroma.PromptPresets",
  beforeRegisterNodeDef(nodeType, nodeData) {
    if (nodeData.name !== CLASS) return;
    capComputeSizeInNodes2(nodeType);

    const origCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function () {
      const r = origCreated?.apply(this, arguments);
      const node = this;
      if (node.size[0] < DEFAULT_W) node.size[0] = DEFAULT_W;
      if (node.size[1] < DEFAULT_H) node.size[1] = DEFAULT_H;   // a saved node gets its own size back in configure()
      const bornInLoad = isGraphLoading();
      queueMicrotask(() => {
        injectCSS();
        const P = buildFace();
        node._pixPP = P;
        installCanvasZoomPassthrough(P.root);
        installNodeAccent(node, P.root);
        const widget = node.addDOMWidget("presets", "pixaroma_prompt_presets", P.root, {
          serialize: false,
          getMinHeight: () => WIDGET_MIN_H,   // a CONSTANT (VC#18): never the live content
        });
        applyAdaptiveCanvasOnly(widget);
        labelFromNodeTitle(node, widget);   // App mode shows the node's title, not the widget's name
        wire(node);
        // A new size re-wraps the boxes or changes their room: fit them again (fitRest). Also the first real layout.
        let last = "";
        P.ro = new ResizeObserver(() => {
          const PP = node._pixPP;
          const w = PP?.root.offsetWidth || 0;
          const key = w + "x" + (PP?.root.offsetHeight || 0);
          // not drawn (zoomed far out, off screen, inside a subgraph): fitRest could not measure anything that
          // changed meanwhile, the text size too, so it runs again when the face is back, at the same size as well
          if (w < 100) { last = ""; return; }
          if (key === last) return;
          last = key;
          fitRest(node);
        });
        P.ro.observe(P.root);
        // ComfyUI's text size, or this node's own (right-click > Text size): the lines get taller or shorter
        onTextSizeChange(P.root, () => {
          fitRest(node);
          for (const { inp } of node._pixPP?.inputs?.values() || []) fitOpen(inp);
        });
        // A fresh drop (never on the load path): core's own height so the first Ctrl+Z cannot grow it (VC#28).
        if (!bornInLoad && !isGraphLoading() && !isVueNodes()) growToCoreMinHeight(node);
        render(node);
        // Nothing is written here, ever (VC#18): an untouched node runs the live default preset, and its
        // own copy (snap) is taken the first time the user picks something.
        if (node.graph) loadLibrary().then(() => { if (node._pixPP) render(node); });
      });
      return r;
    };

    const origConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function () {
      const r = origConfigure?.apply(this, arguments);
      render(this);
      return r;
    };

    const origConn = nodeType.prototype.onConnectionsChange;
    nodeType.prototype.onConnectionsChange = function () {
      const r = origConn?.apply(this, arguments);
      render(this);   // DOM only: no saved state, so no loading gate needed (VC#19)
      return r;
    };

    const origResize = nodeType.prototype.onResize;
    nodeType.prototype.onResize = function (size) {
      if (!isVueNodes() && !isGraphLoading()) {
        if (size[0] < MIN_W) size[0] = MIN_W;
      }
      return origResize?.apply(this, arguments);
    };

    const origRemoved = nodeType.prototype.onRemoved;
    nodeType.prototype.onRemoved = function () {
      closePopup();
      this._pixPP?.ro?.disconnect();
      this._pixPP = null;
      return origRemoved?.apply(this, arguments);
    };
  },
});

// ---- Run: decide what runs, inject it (VC#9). Subgraph-safe node lookup (Prompt Each's index) ----
function nodeIndex() {
  const index = new Map();
  const visit = (graph) => {
    if (!graph) return;
    for (const n of graph._nodes || graph.nodes || []) {
      if (!n) continue;
      if (n.comfyClass === CLASS || n.type === CLASS) index.set(String(n.id), n);
      const inner = n.subgraph || n.graph || n._graph;
      if (inner && inner !== graph) visit(inner);
    }
  };
  visit(app.graph);
  return index;
}
function findNode(index, promptId) {
  const s = String(promptId);
  if (index.has(s)) return index.get(s);
  const tail = s.includes(":") ? s.slice(s.lastIndexOf(":") + 1) : null;
  return tail && index.has(tail) ? index.get(tail) : null;
}

const origGraphToPrompt = app.graphToPrompt;
app.graphToPrompt = async function (...args) {
  let index = null;
  try {
    index = nodeIndex();
    if (index.size) {
      await loadLibrary();
      // PRE-PASS, before ComfyUI serializes: Random picks now and keeps the pick on the node, so the
      // workflow saved with the picture records which preset made it (improvement 5, Seed's way).
      for (const node of index.values()) {
        if (node.mode === 2 || node.mode === 4) continue;
        const st = readState(node);
        // The dice on the Mix with row (12-18): This one and Random draw the second style here too, on the node, so the
        // saved workflow says which pair made the picture. All draws one per preset in runItems.
        const dice = mixRandom(st) && st.run !== "all";
        if (st.run !== "random" && !dice) continue;
        let changed = false;
        if (st.run === "random") {
          // The pick runs in the mode the face SHOWED (Quick rule 6): randomPick filters by it, so it must also be the
          // stored mode, or a style picked while an Edit prompt showed Edit ran its Text to image text (review 12-16:
          // All presets mixes edit prompts and styles, 29 of 30 Runs sent t2i)
          st.mode = runMode(st);
          const p = randomPick(st, st.id);
          if (p) { st.id = p.id; st.snap = makeSnap(p); changed = true; }
        }
        const first = dice && runMode(st) === "t2i" ? currentSnap(st) : null;
        if (first && canMix(first.tpl?.t2i, first.style)) {
          const m = drawSecond(st, st.id);
          if (m) { st.mix = mixSnap(m, true); changed = true; }
        }
        if (changed) { writeState(node, st); render(node); }
      }
    }
  } catch (e) {
    console.error("Pixaroma.PromptPresets: random pick failed", e);
  }
  const result = await origGraphToPrompt.apply(this, args);
  try {
    const prompt = result?.output;
    if (prompt && typeof prompt === "object" && index?.size) {
      for (const key of Object.keys(prompt)) {
        const entry = prompt[key];
        if (!entry || entry.class_type !== CLASS) continue;
        const node = findNode(index, key);
        if (!node) continue;
        entry.inputs = entry.inputs || {};
        entry.inputs.PromptPresetsState = JSON.stringify({ v: 1, items: runItems(readState(node), isWired(node, "background")) });
      }
    }
  } catch (e) {
    console.error("Pixaroma.PromptPresets: graphToPrompt hook failed", e);
  }
  return result;
};
