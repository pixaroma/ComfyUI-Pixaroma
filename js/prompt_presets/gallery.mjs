// Prompt Presets: the gallery (Browse). Full screen: sidebar (Favorites, Recent, groups and categories,
// Our order / A-Z / My order, Hidden), search over EVERY category, chips Ours / Mine, a picture size
// slider, cards with a menu. Click a card = use it and close. The graph's Ctrl+Z is blocked while open
// (graph-undo-guard.md). Editing, templates, import / export: gallery_edit.mjs.
import { installGraphUndoGuard } from "../shared/graph_undo_guard.mjs";
import { passComfyShortcut } from "../shared/text_shortcuts.mjs";
import { pixConfirm } from "../shared/confirm_dialog.mjs";
import {
  loadLibrary, onLibraryChange, categories, presetsOf, category, findPreset, allPresets, pictureUrl, worksOn, weakOn, isListCat,
  toggleFavorite, setHidden, saveUser, lib, FAV, RECENT, favorites, recent, orderMode, presetOrder, toast,
  setToastSink, foldText,
} from "./store.mjs";
import { GALLERY_CSS } from "./gallery_css.mjs";
import { openEditor, openTemplates, newCategory, exportFile, importFile, copyPresetText } from "./gallery_edit.mjs";

let G = null;   // the one open gallery

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let cssDone = false;

// `note` says what a pick is for (the second style); `cat` / `focusId` = where it opens. select() answering false keeps
// the gallery open (that card cannot be used here).
export function openGallery(node, { select, note = "", cat = "", focusId = "" } = {}) {
  if (G) { G.close(); }
  if (!cssDone) {
    cssDone = true;
    const s = document.createElement("style");
    s.textContent = GALLERY_CSS;
    document.head.appendChild(s);
  }
  const st = node?.properties?.pixPresets || {};
  const g = {
    node, select, cat: cat || (typeof st.cat === "string" ? st.cat : "all"), q: "", chip: "all",
    size: Number(localStorage.getItem("pixaroma.promptPresets.cardSize")) || 150, focusId: focusId || st.id,
  };
  G = g;
  const back = document.createElement("div");
  back.className = "pix-pgal";
  back.innerHTML = `
  <div class="pix-pgal-win" role="dialog" aria-label="Prompt Presets gallery">
    <div class="pix-pgal-top">
      <div class="pix-pgal-title"><b>Prompt Presets</b> <span>Pixaroma</span>${note ? `<div class="pix-pgal-note">${esc(note)}</div>` : ""}</div>
      <input class="pix-pgal-q" type="search" placeholder="Search every category (name, style words)" aria-label="Search">
      <div class="pix-pgal-chips"></div>
      <label class="pix-pgal-size" title="Picture size"><span>Size</span><input type="range" min="96" max="260" step="2" aria-label="Picture size"></label>
      <button class="pix-pgal-b is-primary" data-a="new" title="Make your own preset">+ New preset</button>
      <button class="pix-pgal-b" data-a="import" title="Add presets from a file someone shared">Import</button>
      <button class="pix-pgal-b" data-a="export" title="Save your presets (or one category) to a file">Export</button>
      <button class="pix-pgal-x" data-a="close" title="Close (Esc)" aria-label="Close">✕</button>
    </div>
    <div class="pix-pgal-body">
      <div class="pix-pgal-side"></div>
      <div class="pix-pgal-main"><div class="pix-pgal-head"></div><div class="pix-pgal-grid"></div></div>
      <div class="pix-pgal-drawer" hidden></div>
    </div>
    <div class="pix-pgal-undo" hidden><span></span><button>Undo</button></div>
  </div>`;
  document.body.appendChild(back);
  g.back = back;
  g.render = () => renderAll(g);
  g.win = back.querySelector(".pix-pgal-win");
  g.side = back.querySelector(".pix-pgal-side");
  g.head = back.querySelector(".pix-pgal-head");
  g.grid = back.querySelector(".pix-pgal-grid");
  g.drawer = back.querySelector(".pix-pgal-drawer");
  g.chips = back.querySelector(".pix-pgal-chips");
  const q = back.querySelector(".pix-pgal-q");
  const size = back.querySelector(".pix-pgal-size input");
  size.value = g.size;
  g.grid.style.setProperty("--pix-pgal-card", g.size + "px");
  g.undoOff = installGraphUndoGuard(() => !!back.isConnected);
  g.libOff = onLibraryChange(() => renderAll(g));
  setToastSink((msg, severity) => showBar(g, msg, { severity }));

  q.addEventListener("input", () => { g.q = q.value.trim(); renderGrid(g); });
  q.addEventListener("keydown", (e) => { if (passComfyShortcut(e, q)) return; e.stopPropagation(); if (e.key === "Escape") { if (q.value) { q.value = ""; g.q = ""; renderGrid(g); } else g.close(); } });
  size.addEventListener("input", () => {
    g.size = +size.value;
    g.grid.style.setProperty("--pix-pgal-card", g.size + "px");
    try { localStorage.setItem("pixaroma.promptPresets.cardSize", String(g.size)); } catch (_e) { /* ok */ }
  });
  back.querySelector(".pix-pgal-top").addEventListener("click", (e) => {
    const a = e.target.closest("[data-a]")?.dataset.a;
    if (a === "close") g.close();
    else if (a === "new") openEditor(g, null, { cat: realCat(g) });
    else if (a === "import") importFile(g);
    else if (a === "export") exportMenu(g, e.target.closest("[data-a]"));
  });
  const onKey = (e) => {
    if (e.key !== "Escape" || !back.isConnected) return;
    if (menu) { e.stopPropagation(); closeMenu(); return; }   // Esc closes an open card / Export menu first
    if (e.target === q && q.value) return;   // the search box clears itself first (this capture listener runs before it)
    if (document.querySelector(".pix-cfm-back, .pix-presets-pop")) return;
    e.stopPropagation();
    if (!g.drawer.hidden) { g.drawer.hidden = true; g.drawer.textContent = ""; return; }
    g.close();
  };
  window.addEventListener("keydown", onKey, true);
  g.close = () => {
    if (G === g) { G = null; setToastSink(null); }
    clearTimeout(g.undoT);
    window.removeEventListener("keydown", onKey, true);
    closeMenu();
    g.libOff?.();
    g.undoOff?.();
    back.remove();
  };
  // A pointerdown on the dim backdrop closes; inside the window never does.
  back.addEventListener("pointerdown", (e) => { if (e.target === back) g.close(); });
  renderAll(g);
  loadLibrary(true).then(() => { if (G === g) { renderAll(g); scrollToFocus(g); } });
  setTimeout(() => q.focus(), 0);
  return g;
}

// "Hidden" in the left column (the user 12-15: the Hidden chip never counted a hidden CATEGORY, so a category
// hidden on its own could not be found again). It lists every preset out of view, and while it is open the
// hidden categories show in the column too, each with Show in its right-click menu.
const HIDDEN = "__hidden";
// Out of view: hidden itself, or its category is hidden (the node's own search skips those too).
function isOff(p) { return p.hidden || !!category(p.cat)?.hidden; }
// Search finds words with or without accents ("acuarela" finds "acuarelă"): store.mjs foldText, on BOTH sides.
const fold = foldText;

function realCat(g) { return g.cat && g.cat !== "all" && g.cat !== FAV && g.cat !== RECENT && g.cat !== HIDDEN ? g.cat : null; }

export function renderAll(g) {
  if (!g.back?.isConnected) return;
  renderSide(g);
  renderGrid(g);
}

function renderSide(g) {
  const mode = orderMode();
  const pOrder = presetOrder();
  const off = allPresets().filter(isOff);
  const hasHidden = off.length > 0 || categories({ includeHidden: true }).some((c) => c.hidden);
  if (g.cat === HIDDEN && !hasHidden) g.cat = "all";   // the last one shown again: nothing left to list
  const all = allPresets().length - off.length;
  let html = `<div class="pix-pgal-ord" role="group" aria-label="Category order">`
    + ["ours", "az", "mine"].map((m) => `<button data-ord="${m}" class="${mode === m ? "is-sel" : ""}">${{ ours: "Our order", az: "A-Z", mine: "My order" }[m]}</button>`).join("")
    + `</div><div class="pix-pgal-ord pix-pgal-pord" role="group" aria-label="Preset order"><span>Presets</span>`
    + ["az", "ours"].map((m) => `<button data-pord="${m}" class="${pOrder === m ? "is-sel" : ""}"${m === "ours" ? ' title="The best known and strongest first, similar ones together, eras in decade order"' : ""}>${m === "ours" ? "Our order" : "A-Z"}</button>`).join("") + `</div>`;
  const item = (id, label, n, extra = "", cls = "") => `<div class="pix-pgal-cat ${g.cat === id ? "is-sel" : ""} ${cls}" data-cat="${esc(id)}" role="button" tabindex="0">`
    + `<span class="pix-pgal-cat-l">${esc(label)}</span><span class="pix-pgal-cat-n">${n}</span>${extra}</div>`;
  html += item("all", "All presets", all) + item(FAV, "★ Favorites", favorites().length) + item(RECENT, "Recent", recent().length)
    + (hasHidden ? item(HIDDEN, "Hidden", off.length, "", "is-hidden-place") : "");
  // Hidden categories are listed only while Hidden (or one of them) is open, dimmed, in their usual place.
  const showHiddenCats = g.cat === HIDDEN || !!category(g.cat)?.hidden;
  let group = null;
  let mineShown = false;
  for (const c of categories({ includeHidden: true })) {
    if (c.hidden && !showHiddenCats) continue;
    if (c.group !== group) { group = c.group; html += `<div class="pix-pgal-grp${group === "Pixaroma" ? " pix-pgal-grp-own" : ""}">${esc(group)}</div>`; }
    if (c.group === "Mine") mineShown = true;
    const arrows = mode === "mine" ? `<span class="pix-pgal-mv"><button data-mv="-1" data-id="${esc(c.id)}" title="Move up" aria-label="Move ${esc(c.name)} up">▲</button><button data-mv="1" data-id="${esc(c.id)}" title="Move down" aria-label="Move ${esc(c.name)} down">▼</button></span>` : "";
    // a hidden category counts ALL its presets, the cards it shows when opened (review 12-15: 33 left, 35 in it)
    html += item(c.id, (c.hidden ? "(hidden) " : "") + c.name + (c.edited ? " ✎" : ""), presetsOf(c.id, { includeHidden: !!c.hidden }).length, arrows, c.hidden ? "is-off" : "");
  }
  if (!mineShown) html += `<div class="pix-pgal-grp">Mine</div>`;   // the place + New category belongs to
  html += `<button class="pix-pgal-newcat" data-a="newcat">+ New category</button>`;
  g.side.innerHTML = html;
  g.side.onclick = (e) => {
    const mv = e.target.closest("[data-mv]");
    if (mv) { e.stopPropagation(); moveCat(mv.dataset.id, +mv.dataset.mv); return; }
    const o = e.target.closest("[data-ord]");
    if (o) { saveUser((u) => { u.order = { ...(u.order || {}), mode: o.dataset.ord, categories: u.order?.categories?.length ? u.order.categories : categories({ includeHidden: true }).map((c) => c.id) }; }); return; }
    const po = e.target.closest("[data-pord]");
    if (po) { saveUser((u) => { u.order = { ...(u.order || { mode: "ours", categories: [] }), presets: po.dataset.pord }; }); return; }
    if (e.target.closest("[data-a=newcat]")) { newCategory(g); return; }
    const c = e.target.closest("[data-cat]");
    if (c) { g.cat = c.dataset.cat; g.q = ""; g.back.querySelector(".pix-pgal-q").value = ""; renderAll(g); g.grid.scrollTop = 0; }
  };
  g.side.onkeydown = (e) => { if (e.key === "Enter") e.target.closest("[data-cat]")?.click(); };
  // Right-click on a category = its menu (the user 12-15: the browser's Copy / Select All showed there).
  // All presets / Favorites / Recent are not categories: they keep no menu.
  g.side.oncontextmenu = (e) => {
    const el = e.target.closest("[data-cat]");
    const id = el?.dataset.cat;
    const c = id && id !== "all" && id !== FAV && id !== RECENT ? category(id) : null;
    if (!c) return;
    e.preventDefault();
    catMenu(g, c, el, menuPoint(e));
  };
}

// A right-click's point; a keyboard-opened menu (Shift+F10, the menu key) has none: open it at the element.
function menuPoint(e) { return e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : null; }

// The category actions, ONE copy for the buttons above the cards and the right-click menu.
async function catAction(g, c, a) {
  if (a === "open") { g.cat = c.id; g.q = ""; g.back.querySelector(".pix-pgal-q").value = ""; renderAll(g); g.grid.scrollTop = 0; }
  else if (a === "tpl") openTemplates(g, c);
  else if (a === "hidecat") {
    const hide = !c.hidden;
    withUndo(g, hide ? `"${c.name}" hidden. It is under Hidden on the left.` : `"${c.name}" shown again.`,
      () => setHidden(["cat:" + c.id], hide), () => { if (hide && g.cat === c.id) g.cat = "all"; });
  }
  else if (a === "delcat") {
    const n = presetsOf(c.id, { includeHidden: true }).length;
    const ok = await pixConfirm({ title: "Delete category", message: `Delete "${c.name}" and its ${n} presets?\nExport it first if you might want it back.`, okText: "Delete", danger: true });
    if (ok) withUndo(g, "Category deleted.", () => saveUser((u) => {
      u.categories = u.categories.filter((x) => x.id !== c.id);
      u.presets = u.presets.filter((p) => p.cat !== c.id);
    }), () => { if (g.cat === c.id) g.cat = "all"; });   // a right-click delete of ANOTHER category stays where you are
  }
}

function catMenu(g, c, anchor, at) {
  const mine = c.src === "mine";
  const items = [];
  if (g.cat !== c.id || g.q) items.push({ label: "Open", run: () => catAction(g, c, "open") });
  items.push({ label: mine ? "Rename and templates" : "Templates", run: () => catAction(g, c, "tpl") });
  items.push({ label: c.hidden ? "Show category" : "Hide category", run: () => catAction(g, c, "hidecat") });
  if (mine) items.push({ sep: true }, { label: "Delete category", danger: true, run: () => catAction(g, c, "delcat") });
  showMenu(anchor, items, at);
}

function moveCat(id, dir) {
  saveUser((u) => {
    const ids = u.order?.categories?.length ? [...u.order.categories] : categories({ includeHidden: true }).map((c) => c.id);
    for (const c of categories({ includeHidden: true })) if (!ids.includes(c.id)) ids.push(c.id);
    const i = ids.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return false;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    u.order = { ...(u.order || {}), mode: "mine", categories: ids };
  });
}

function listFor(g) {
  let list;
  if (g.q) {
    const words = fold(g.q).split(/\s+/).filter(Boolean);
    list = allPresets().filter((p) => {
      if (isOff(p)) return false;   // what you hid stays out of search (find it under Hidden)
      const hay = fold(p.name + " " + (p.style || "") + " " + (p.sub || "") + " " + p.catName + " " + Object.values(p.text || {}).join(" ")
        + " " + (p.aka || []).join(" "));   // aka = old / merged names, still found (12-15)
      return words.every((w) => hay.includes(w));
    });
  } else if (g.cat === "all") list = allPresets().filter((p) => !isOff(p));
  else if (g.cat === HIDDEN) list = allPresets().filter(isOff);
  else {
    list = presetsOf(g.cat, { includeHidden: true });
    if (!category(g.cat)?.hidden) list = list.filter((p) => !p.hidden);   // a hidden category you opened shows all of it
  }
  const counts = { all: list.length, ours: 0, mine: 0 };
  for (const p of list) { if (p.src === "mine") counts.mine++; else counts.ours++; }
  const shown = list.filter((p) => g.chip === "all" || (g.chip === "mine" ? p.src === "mine" : p.src !== "mine"));
  return { shown, counts };
}

export function renderGrid(g) {
  if (!g.back?.isConnected) return;
  const { shown, counts } = listFor(g);
  const chip = (id, label, n) => `<button data-chip="${id}" class="${g.chip === id ? "is-sel" : ""}${n ? "" : " is-zero"}" ${n || g.chip === id ? "" : "disabled"}>${label} (${n})</button>`;
  g.chips.innerHTML = chip("all", "All", counts.all) + chip("ours", "Ours", counts.ours) + chip("mine", "Mine", counts.mine);
  g.chips.onclick = (e) => { const b = e.target.closest("[data-chip]"); if (b && !b.disabled) { g.chip = b.dataset.chip; renderAll(g); } };
  // search results span every category: no Templates / Hide / Delete for the one open before (review 12-15)
  const c = !g.q && realCat(g) ? category(g.cat) : null;
  const hid = g.cat === HIDDEN && !g.q;
  const title = g.q ? `Search: ${esc(g.q)}` : g.cat === "all" ? "All presets" : g.cat === FAV ? "★ Favorites" : g.cat === RECENT ? "Recent" : hid ? "Hidden" : esc(c?.name || "");
  g.head.innerHTML = `<div class="pix-pgal-h-t">${title} <span>${shown.length}</span></div>`
    + (hid ? `<div class="pix-pgal-h-note">Right-click a card, or a (hidden) category on the left, to show it again.</div>` : "")
    + (c ? `<div class="pix-pgal-h-b"><button class="pix-pgal-b" data-h="tpl" title="The words around the style phrase, for every preset of this category">Templates</button>`
      + `<button class="pix-pgal-b" data-h="hidecat">${c.hidden ? "Show category" : "Hide category"}</button>`
      + (c.src === "mine" ? `<button class="pix-pgal-b is-danger" data-h="delcat">Delete category</button>` : "") + `</div>` : "");
  g.head.onclick = (e) => {
    const a = e.target.closest("[data-h]")?.dataset.h;
    if (a && c) catAction(g, c, a);
  };
  if (!shown.length) {
    g.grid.innerHTML = `<div class="pix-pgal-empty">${lib() ? (g.cat === FAV ? "No favorites yet. Click the star on a card to add one."
      : hid ? "No hidden presets. A hidden category is in the list on the left." : "Nothing here.") : "Loading..."}</div>`;
    return;
  }
  const showCat = !!g.q || g.cat === "all" || g.cat === FAV || g.cat === RECENT || g.cat === HIDDEN || isListCat(g.cat);
  g.grid.innerHTML = shown.map((p) => {
    const url = pictureUrl(p);
    const dot = p.src === "mine" ? "mine" : p.src === "edited" ? "edited" : "ours";
    const mode = p.text?.edit && !p.style ? "edit" : "t2i";
    const w = worksOn(p, mode);
    const weak = w ? "" : weakOn(p, mode);
    return `<div class="pix-pgal-card${p.id === g.focusId ? " is-cur" : ""}${isOff(p) ? " is-hidden" : ""}" data-id="${esc(p.id)}" tabindex="0" title="${esc(p.style || p.text?.edit || p.text?.t2i || "")}">`
      + `<div class="pix-pgal-pic">${url ? `<img loading="lazy" decoding="async" alt="" src="${esc(url)}">` : `<span>No picture yet</span>`}`
      + `<button class="pix-pgal-star${p.fav ? " is-on" : ""}" data-c="fav" title="${p.fav ? "Remove from Favorites" : "Add to Favorites"}" aria-label="Favorite">${p.fav ? "★" : "☆"}</button>`
      + `<button class="pix-pgal-more" data-c="menu" title="More" aria-label="More actions for ${esc(p.name)}">⋯</button></div>`
      + `<div class="pix-pgal-name"><span class="pix-presets-dot is-${dot}" aria-hidden="true"></span><span>${esc(p.name)}</span></div>`
      + `<div class="pix-pgal-sub">${esc(showCat ? p.catName : (p.sub || (p.best ? "Best for " + p.best : w ? "Works on " + w : weak ? "Weak on " + weak : "")))}${p.outdated ? " · ours updated" : ""}</div></div>`;
  }).join("");
  g.grid.onclick = (e) => {
    const card = e.target.closest(".pix-pgal-card");
    if (!card) return;
    const p = findPreset(card.dataset.id);
    if (!p) return;
    const c2 = e.target.closest("[data-c]")?.dataset.c;
    if (c2 === "fav") { toggleFavorite(p.id); return; }
    if (c2 === "menu") { cardMenu(g, p, e.target.closest("[data-c]")); return; }
    use(g, p);
  };
  // Right-click on a card = the same menu as its three dots (12-15, with the categories' right-click).
  g.grid.oncontextmenu = (e) => {
    const card = e.target.closest(".pix-pgal-card");
    const p = card && findPreset(card.dataset.id);
    if (!p) return;
    e.preventDefault();
    cardMenu(g, p, card.querySelector("[data-c=menu]") || card, menuPoint(e));
  };
  g.grid.onkeydown = (e) => {
    if (e.key !== "Enter" || e.target.closest("[data-c]")) return;   // Enter on the star / menu = that button's click
    const p = findPreset(e.target.closest(".pix-pgal-card")?.dataset.id);
    if (p) use(g, p);
  };
}

function use(g, p) {
  if (p.hidden) { toast("This preset is hidden. Show it again first (right-click it).", "info"); return; }
  if (category(p.cat)?.hidden) { toast(`Its category "${p.catName}" is hidden. Show the category first (right-click it).`, "info"); return; }
  if (g.select?.(p, g.q ? null : g.cat) === false) return;
  g.close();
}

function scrollToFocus(g) {
  const el = g.grid.querySelector(".pix-pgal-card.is-cur");
  el?.scrollIntoView({ block: "center" });
}

// The message bar at the bottom of the window: a plain message (the gallery covers ComfyUI's toasts),
// or a message with Undo for Hide / Back to original / Delete (improvement 8).
function showBar(g, msg, { undo = null, severity = "info", ms = 4500 } = {}) {
  const bar = g.back?.querySelector(".pix-pgal-undo");
  if (!bar) return;
  bar.querySelector("span").textContent = msg;
  bar.classList.toggle("is-warn", severity === "warn" || severity === "error");
  const btn = bar.querySelector("button");
  btn.hidden = !undo;
  btn.onclick = undo ? () => { bar.hidden = true; undo(); } : null;
  bar.hidden = false;
  clearTimeout(g.undoT);
  g.undoT = setTimeout(() => { bar.hidden = true; }, ms);
}

export function withUndo(g, msg, action, after) {
  const before = JSON.parse(JSON.stringify(lib()?.user || {}));
  Promise.resolve(action()).then((ok) => {
    if (ok === false) return;
    after?.();
    renderAll(g);
    // Undo puts back only the parts THIS action changed: a star or a re-order made while the bar shows is kept
    const done = JSON.parse(JSON.stringify(lib()?.user || {}));
    const keys = Object.keys({ ...before, ...done }).filter((k) => k !== "rev" && JSON.stringify(before[k]) !== JSON.stringify(done[k]));
    showBar(g, msg, { ms: 7000, undo: () => saveUser((u) => { for (const k of keys) u[k] = before[k]; }) });
  });
}

// ---- small menus ------------------------------------------------------------------------------
let menu = null;
function closeMenu() {
  if (!menu) return;
  menu.el.remove();
  window.removeEventListener("pointerdown", menu.onDown, true);
  menu = null;
}
// `at` = a right-click's point: the menu opens there (to its right and below, flipped when it would leave
// the window); without it the menu hangs under the anchor, right-aligned (the three dots, Export).
function showMenu(anchor, items, at = null) {
  closeMenu();
  const el = document.createElement("div");
  el.className = "pix-pgal-menu";
  el.setAttribute("role", "menu");
  el.innerHTML = items.map((it, i) => it.sep ? `<div class="pix-pgal-sep"></div>` : `<button role="menuitem" data-i="${i}"${it.danger ? ' class="is-danger"' : ""}>${esc(it.label)}</button>`).join("");
  document.body.appendChild(el);
  const r = at ? { left: at.x, right: at.x, top: at.y, bottom: at.y } : anchor.getBoundingClientRect();
  const w = el.offsetWidth;
  const hgt = el.offsetHeight;
  const x = at ? (at.x + w + 8 > window.innerWidth ? at.x - w : at.x) : r.right - w;
  el.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x)) + "px";
  el.style.top = (r.bottom + hgt + 8 > window.innerHeight ? Math.max(8, r.top - hgt - 4) : r.bottom + (at ? 0 : 4)) + "px";
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-i]");
    if (!b) return;
    const it = items[+b.dataset.i];
    closeMenu();
    it.run();
  });
  const onDown = (e) => { if (!el.contains(e.target)) closeMenu(); };
  window.addEventListener("pointerdown", onDown, true);
  menu = { el, onDown };
}

function cardMenu(g, p, anchor, at = null) {
  const items = [
    { label: "Use it", run: () => use(g, p) },
    { label: "Copy the text", run: () => copyPresetText(g, p) },
    { label: p.src === "ours" ? "Edit (makes your own copy)" : "Edit", run: () => openEditor(g, p) },
    { label: "Duplicate as my preset", run: () => openEditor(g, p, { duplicate: true }) },
    { sep: true },
    p.hidden
      ? { label: "Show again", run: () => withUndo(g, "Shown again.", () => setHidden([p.id], false)) }
      : category(p.cat)?.hidden   // out of view because its CATEGORY is hidden: showing the card alone would do nothing
        ? { label: `Show category "${p.catName}"`, run: () => withUndo(g, `"${p.catName}" shown again.`, () => setHidden(["cat:" + p.cat], false)) }
        : { label: "Hide", run: () => withUndo(g, `"${p.name}" hidden. It is under Hidden on the left.`, () => setHidden([p.id], true)) },
  ];
  if (p.src === "edited" && !p.orphan) {
    items.push({ label: "Back to original", run: () => withUndo(g, "Back to our original.", () => saveUser((u) => { u.presets = u.presets.filter((x) => x.replaces !== p.id); })) });
  }
  if (p.src === "mine" || p.orphan) {   // orphan: there is no original of ours to go back to any more
    items.push({ label: "Delete", danger: true, run: () => withUndo(g, `"${p.name}" deleted.`, () => saveUser((u) => { u.presets = u.presets.filter((x) => (x.replaces || x.id) !== p.id); u.favorites = (u.favorites || []).filter((x) => x !== p.id); })) });
  }
  showMenu(anchor, items, at);
}

function exportMenu(g, anchor) {
  const c = realCat(g) ? category(g.cat) : null;
  const items = [{ label: "Everything of mine (presets, edits, Favorites, Hidden, Templates)", run: () => exportFile(g, null) }];
  if (c) items.push({ label: `Only the category "${c.name}"`, run: () => exportFile(g, c) });
  showMenu(anchor, items);
}
