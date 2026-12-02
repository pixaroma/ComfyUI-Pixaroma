// Props Pixaroma - THE LIBRARY BROWSER: a search box, the categories (grouped) and the props as picture cards.
// One builder for both places it shows: a window over ComfyUI (the face's Prop picker) and the editor's left column.
// Cards are drawn from the code (engine.thumb), lazily: only cards on screen, one per tick, so opening the library
// never holds the page (a card costs 5-80 ms to build and draw).
import { ACC } from "../shared/node_settings.mjs";
import { passComfyShortcut } from "../shared/text_shortcuts.mjs";
import { LIB, thumb } from "./engine.mjs";

let _cssDone = false;
function injectCSS() {
  if (_cssDone) return;
  _cssDone = true;
  const F = "ui-sans-serif,system-ui,sans-serif";
  const s = document.createElement("style");
  s.textContent = `
.pix-pps-lib{display:flex;flex-direction:column;min-height:0;min-width:0;height:100%;font:12px ${F};color:#ddd;}
.pix-pps-lib .q{flex:0 0 auto;display:flex;gap:8px;align-items:center;margin-bottom:8px;}
.pix-pps-lib .q input{flex:1;min-width:0;box-sizing:border-box;height:30px;background:#1d1d1d;border:1px solid #444;border-radius:4px;color:#e0e0e0;font:12px ${F};padding:0 10px;outline:none;}
.pix-pps-lib .q input:focus{border-color:${ACC};}
.pix-pps-lib .q .found{flex:0 0 auto;color:#888;font-size:11px;white-space:nowrap;}
.pix-pps-lib .body{flex:1 1 0;min-height:0;display:flex;gap:10px;}
.pix-pps-lib .cats{flex:0 0 190px;overflow:auto;padding-right:4px;}
.pix-pps-lib.narrow .body{flex-direction:column;}
.pix-pps-lib.narrow .cats{flex:0 0 auto;max-height:34%;}
.pix-pps-lib .grp{color:#8a8a8a;font-size:10.5px;letter-spacing:.4px;text-transform:uppercase;margin:10px 4px 4px;}
.pix-pps-lib .grp:first-child{margin-top:2px;}
.pix-pps-lib .cat{display:flex;width:100%;box-sizing:border-box;align-items:center;gap:6px;margin:0 0 2px;padding:5px 8px;background:none;border:1px solid transparent;border-radius:4px;color:#ccc;font:12px ${F};text-align:left;cursor:pointer;}
.pix-pps-lib .cat:hover{background:rgba(255,255,255,.06);color:#fff;}
.pix-pps-lib .cat.on{background:${ACC};color:#fff;}
.pix-pps-lib .cat .c{margin-left:auto;color:#888;font-size:11px;}
.pix-pps-lib .cat.on .c{color:#fff;}
.pix-pps-lib .cards{flex:1 1 0;min-width:0;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(var(--pps-card,104px),1fr));gap:8px;align-content:start;padding-right:4px;}
.pix-pps-lib .gh{grid-column:1/-1;color:#9a9a9a;font-size:11px;margin:6px 2px 0;}
.pix-pps-lib .card{display:flex;flex-direction:column;align-items:stretch;gap:4px;padding:4px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);border-radius:6px;color:#ddd;font:11.5px ${F};cursor:pointer;text-align:center;min-width:0;}
.pix-pps-lib .card:hover{border-color:${ACC};}
.pix-pps-lib .card.on{border-color:${ACC};box-shadow:0 0 0 1px ${ACC} inset;}
.pix-pps-lib .card .th{aspect-ratio:4/5;width:100%;border-radius:4px;background:#b4b4b8;overflow:hidden;}
.pix-pps-lib .card .th img{width:100%;height:100%;object-fit:cover;display:block;}
.pix-pps-lib .card .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.pix-pps-lib .card .sub{color:#8a8a8a;font-size:10.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:-3px;}
.pix-pps-lib .none{grid-column:1/-1;color:#999;padding:12px 4px;}
.pix-pps-libwin{position:fixed;inset:0;z-index:10940;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;}
.pix-pps-libwin .box{box-sizing:border-box;width:min(1120px,94vw);height:min(780px,88vh);background:#202022;border:1px solid #444;border-radius:8px;box-shadow:0 18px 50px rgba(0,0,0,.6);padding:12px 14px 14px;display:flex;flex-direction:column;}
.pix-pps-libwin .hd{flex:0 0 auto;display:flex;align-items:center;gap:10px;margin-bottom:10px;font:600 14px ${F};color:#eee;}
.pix-pps-libwin .hd .acc{color:${ACC};}
.pix-pps-libwin .hd .n{color:#888;font:400 12px ${F};}
.pix-pps-libwin .hd .x{margin-left:auto;width:28px;height:28px;background:#1d1d1d;border:1px solid #444;border-radius:4px;color:#ccc;font:14px ${F};cursor:pointer;}
.pix-pps-libwin .hd .x:hover{border-color:${ACC};color:#fff;}
.pix-pps-libwin .pix-pps-lib{flex:1 1 0;min-height:0;}
`;
  document.head.appendChild(s);
}

// ── recently used (a per-viewer convenience: browser storage, never the workflow) ──
const RECENT = "pix_props_recent";
export function recentProps() {
  try { return (JSON.parse(localStorage.getItem(RECENT) || "[]") || []).filter((id) => LIB?.PROPS[id]); } catch (_e) { return []; }
}
export function pushRecent(id) {
  try { const r = recentProps().filter((x) => x !== id); r.unshift(id); localStorage.setItem(RECENT, JSON.stringify(r.slice(0, 12))); } catch (_e) { /* private window */ }
}

/** Where a prop lives: { id, name, cat }. Props marked 'test' in CATS (old test renders) are not offered. */
export function propInfo(id) {
  for (const c of LIB.CATS) for (const p of c.props) if (p[0] === id && LIB.PROPS[id]) return { id, name: p[1], cat: c };
  const pr = LIB.PROPS[id];
  return pr ? { id, name: pr.noun ? pr.noun[0].toUpperCase() + pr.noun.slice(1) : id, cat: LIB.CATS[0] } : null;
}
/** The categories with only the props that are live, as [{ ...cat, props }]. */
export function liveCats() {
  return LIB.CATS.map((c) => ({ ...c, props: c.props.filter((p) => p[2] === "live" && LIB.PROPS[p[0]]) })).filter((c) => c.props.length);
}
/** The category object `o` is browsed in: the one it was picked from (`o.cat`) while that still holds it, else the
 *  first live one that does. A prop can sit in two categories (the chest is in Pirate AND Fantasy & game), so the
 *  prop alone cannot say which one the arrows are in (12-02: Next looped Music -> Pirate). */
export function catOf(o) {
  const cats = liveCats(), id = o?.id;
  const held = (c) => c && c.props.some((p) => p[0] === id);
  const mine = o?.cat ? cats.find((c) => c.id === o.cat) : null;
  if (held(mine)) return mine;
  return cats.find(held) || null;
}

// ── the lazy picture queue ──
const _queue = [];
let _running = false, _io = null;
function io() {
  if (_io) return _io;
  _io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      _io.unobserve(e.target);
      _queue.push(e.target);
    }
    pump();
  }, { rootMargin: "120px" });
  return _io;
}
function pump() {
  if (_running) return;
  _running = true;
  const step = () => {
    let im = _queue.shift();
    while (im && !im.isConnected) im = _queue.shift();
    if (!im) { _running = false; return; }
    try {
      const id = im.dataset.id, P = JSON.parse(im.dataset.p || "null");
      const url = thumb(id, P || defaultValues(id), 160, 200, im.dataset.clay || "grey");
      if (url) im.src = url;
    } catch (_e) { /* a card left blank */ }
    setTimeout(step, 0);
  };
  setTimeout(step, 0);
}
/** A card picture: an <img> filled when it scrolls into view. P = null: the prop's first preset. */
export function lazyThumb(id, P = null, clay = "grey") {
  const im = document.createElement("img");
  im.alt = "";
  im.dataset.id = id;
  if (P) im.dataset.p = JSON.stringify(P);
  im.dataset.clay = clay;
  io().observe(im);
  return im;
}
function defaultValues(id) {
  const pr = LIB.PROPS[id];
  return { ...pr.DEF, ...((pr.PRESETS[0] || {}).v || {}) };
}

// A typed word matches the START or END of a word (pot -> Teapot, Honey pot; not Apothecary). A plural that finds
// nothing as typed tries the singular (toys -> Toy car; "keys" still finds only the keys, not hocKEY). A WHOLE word of
// the prop's category name finds the whole category (camping, medical, farm; "table" does not pull in "Kitchen &
// tableware"). Every typed word must match. hit(text, catName) = 0 no, 1 only through the category name, 2 by the
// prop's own words but some only at a word's END ("pet" in carPET), 3 every word at a word's START (listed first).
// corpus = the word lists of every prop text and preset name (for the plural test). An END match needs 3+ letters
// before the typed word, as a real compound has (BATHtub, FOOTball, TEApot): "harp" found sHARP, "ring" spRING (11-28).
// Mirrored in D:\Claude Tests\_props_node\search_probe.mjs (keep the two in step).
const plain = (w) => (w.length >= 5 && /(x|s|ch|sh)es$/.test(w) ? w.slice(0, -2) : w.length >= 4 && /[^s]s$/.test(w) ? w.slice(0, -1) : w);
const wordsOf = (s) => String(s).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const propText = (p) => `${p[1]} ${LIB.PROPS[p[0]]?.noun || ""} ${LIB.PROPS[p[0]]?.tags || ""}`;
function matcher(term, corpus) {
  const own = (hw, ws) => ws.some((w) => hw.some((x) => x.startsWith(w) || (x.endsWith(w) && x.length - w.length >= 3)));
  const words = wordsOf(term).map((w) => (plain(w) !== w && !corpus.some((hw) => own(hw, [w])) ? [w, plain(w)] : [w]));
  return (s, catName = "") => {
    const hw = wordsOf(s), cw = wordsOf(catName).map(plain);
    let q = 3;
    for (const ws of words) {
      if (ws.some((w) => hw.some((x) => x.startsWith(w)))) continue;
      if (own(hw, ws)) { q = Math.min(q, 2); continue; }
      if (!ws.some((w) => cw.includes(plain(w)))) return 0;
      q = 1;
    }
    return q;
  };
}

/**
 * The browser. opts: { current(): propId, onPick(id, catId), onPickPreset(id, presetIndex, catId), clay(): clayId, startCat, narrow }
 * (catId = the category the card was listed under, undefined in Recently used)
 * Returns { el, input, redraw(), setCat(id) }.
 */
export function createLibraryBrowser(opts) {
  injectCSS();
  const cats = liveCats();
  const el = document.createElement("div");
  el.className = "pix-pps-lib" + (opts.narrow ? " narrow" : "");
  const q = document.createElement("div"); q.className = "q";
  const input = document.createElement("input");
  input.type = "search"; input.placeholder = "Search props and presets (chair, pot, mushroom)";
  input.setAttribute("aria-label", "Search props and presets");
  input.autocomplete = "off"; input.spellcheck = false;
  const found = document.createElement("span"); found.className = "found";
  q.append(input, found);
  const body = document.createElement("div"); body.className = "body";
  const catEl = document.createElement("div"); catEl.className = "cats";
  const cardEl = document.createElement("div"); cardEl.className = "cards";
  body.append(catEl, cardEl);
  el.append(q, body);
  const total = cats.reduce((n, c) => n + c.props.length, 0);
  let cat = opts.startCat || (propInfo(opts.current())?.cat.id) || cats[0].id, corpus = null;
  const getCorpus = () => corpus || (corpus = cats.flatMap((c) => c.props.flatMap((p) =>
    [wordsOf(propText(p)), ...(LIB.PROPS[p[0]]?.PRESETS || []).map((pr) => wordsOf(pr.name))])));

  const mkCat = (id, name, n) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "cat" + (cat === id && !input.value.trim() ? " on" : "");
    const a = document.createElement("span"); a.textContent = name;
    const c = document.createElement("span"); c.className = "c"; c.textContent = String(n);
    b.append(a, c);
    b.addEventListener("click", () => { cat = id; input.value = ""; draw(); });
    catEl.appendChild(b);
  };
  const card = (id, name, sub, P, onClick) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "card" + (id === opts.current() && !P ? " on" : "");
    b.title = name;
    const th = document.createElement("div"); th.className = "th";
    th.appendChild(lazyThumb(id, P, opts.clay?.() || "grey"));
    const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = name;
    b.append(th, nm);
    if (sub) { const s = document.createElement("span"); s.className = "sub"; s.textContent = sub; b.appendChild(s); }
    b.addEventListener("click", onClick);
    return b;
  };

  function draw() {
    catEl.textContent = "";
    const rec = recentProps();
    if (rec.length) mkCat("recent", "Recently used", rec.length);
    mkCat("all", "All props", total);
    for (const [gid, gname] of LIB.GROUPS) {
      const cs = cats.filter((c) => c.grp === gid);
      if (!cs.length) continue;
      const gh = document.createElement("div"); gh.className = "grp"; gh.textContent = gname; catEl.appendChild(gh);
      for (const c of cs) mkCat(c.id, c.name, c.props.length);
    }
    cardEl.textContent = "";
    const term = input.value.trim(), hit = term ? matcher(term, getCorpus()) : null;
    let shown = 0;
    const secs = cat === "recent" && !term
      ? [{ id: "recent", name: "Recently used", props: rec.map((id) => { const f = propInfo(id); return [id, f.name, "live"]; }) }]
      : cats.filter((c) => term || cat === "all" || c.id === cat);
    const seen = new Set(), seenPre = new Set(), later = [];
    const head = (text) => { const h = document.createElement("div"); h.className = "gh"; h.textContent = text; cardEl.appendChild(h); };
    // a pick says the category its card was listed under (the face's arrows stay there, 12-02); "Recently used" none
    const catArg = (c) => (c.id === "recent" ? undefined : c.id);
    const propCards = (list, catId) => {
      for (const [id, name] of list) {
        seen.add(id);
        const np = LIB.PROPS[id].PRESETS.length;
        cardEl.appendChild(card(id, name, np > 1 ? `${np} presets` : "", null, () => opts.onPick(id, catId)));
        shown++;
      }
    };
    // tags = other words people type for it ("shoe" finds the sneaker, "thermos" the tumbler); set in library.mjs.
    // A search lists the props its words NAME first: the categories where a word STARTS a name (Pets for "pet") before
    // the ones that match only a word's end (carPET), then "More in <category>" for the rest of a category whose name
    // it is ("phone" shows the Phone, Rotary phone and Microphone before the other gadgets).
    const rows = [], namedCats = new Set();
    for (const c of secs) {
      if (!term) { rows.push({ c, items: c.props, pres: [] }); continue; }
      const score = new Map(c.props.map((p) => [p, hit(propText(p), c.name)]));
      const named = c.props.filter((p) => score.get(p) >= 2), more = c.props.filter((p) => score.get(p) === 1);
      const pres = c.props.filter((p) => !named.includes(p)).flatMap(([id, name]) =>
        (LIB.PROPS[id]?.PRESETS || []).map((pr, i) => ({ id, name, pr, i, q: hit(pr.name) })).filter((x) => x.q));
      rows.push({ c, items: named, pres, best: Math.max(0, ...named.map((p) => score.get(p)), ...pres.map((x) => x.q)) });
      if (more.length) later.push({ c, more });
    }
    if (term) rows.sort((a, b) => b.best - a.best);   // a stable sort: the category order stays inside a rank
    for (const { c, items, pres } of rows) {
      const list = term ? items.filter((p) => !seen.has(p[0])) : items;
      if (!list.length && !pres.length) continue;
      // a search's named props fill ONE grid (a header per category left one card per row); "All props" keeps them
      if (!term && cat === "all") head(c.name);
      if (list.length) namedCats.add(c.id);
      propCards(list, catArg(c));
      // a prop in two categories (the Jar: vessels + packaging) offers its presets in both: show each preset once
      for (const x of pres.slice(0, 24)) {
        if (seenPre.has(`${x.id}:${x.i}`)) continue;
        seenPre.add(`${x.id}:${x.i}`);
        cardEl.appendChild(card(x.id, x.pr.name, `${x.name} preset`, x.pr.v, () => opts.onPickPreset(x.id, x.i, catArg(c))));
        shown++;
      }
    }
    for (const { c, more } of later) {
      const rest = more.filter((p) => !seen.has(p[0]));
      if (!rest.length) continue;
      head(namedCats.has(c.id) ? `More in ${c.name}` : c.name);
      propCards(rest, catArg(c));
    }
    found.textContent = term ? `${shown} found` : "";
    if (!cardEl.children.length) { const n = document.createElement("div"); n.className = "none"; n.textContent = "Nothing found. Try another word (bottle, chair, rock, lamp)."; cardEl.appendChild(n); }
    const on = catEl.querySelector(".cat.on");
    if (on && !term) {
      const top = on.offsetTop - catEl.offsetTop;
      if (top < catEl.scrollTop || top > catEl.scrollTop + catEl.clientHeight - on.offsetHeight) catEl.scrollTop = top - catEl.clientHeight / 2;
    }
  }
  input.addEventListener("input", draw);
  // _pixKey: inside the editor the framework stops keys at the window, so the editor calls this itself
  input.addEventListener("keydown", input._pixKey = (e) => {
    if (passComfyShortcut(e, input)) return;   // Ctrl+S / Ctrl+Enter still reach ComfyUI (UI#44)
    e.stopPropagation();
    if (e.key === "Enter") cardEl.querySelector(".card")?.click();
  });
  draw();
  return { el, input, redraw: draw, setCat(id) { cat = id; draw(); } };
}

let _win = null;
export function closeLibraryWindow() {
  if (!_win) return;
  try { _win.remove(); } catch (_e) { /* gone */ }
  document.removeEventListener("keydown", _win._esc, true);
  _win = null;
}
/** The library as a window over ComfyUI (from the node face). */
export function openLibraryWindow(opts) {
  closeLibraryWindow();
  injectCSS();
  const win = document.createElement("div");
  win.className = "pix-pps-libwin";
  win.setAttribute("role", "dialog"); win.setAttribute("aria-label", "Props library");
  const box = document.createElement("div"); box.className = "box";
  const hd = document.createElement("div"); hd.className = "hd";
  const t = document.createElement("span"); t.innerHTML = 'Props <span class="acc">Pixaroma</span>';
  const n = document.createElement("span"); n.className = "n";
  const x = document.createElement("button"); x.type = "button"; x.className = "x"; x.textContent = "✕";
  x.title = "Close the library"; x.setAttribute("aria-label", x.title);
  hd.append(t, n, x);
  const br = createLibraryBrowser({
    ...opts,
    onPick: (id, cat) => { closeLibraryWindow(); opts.onPick(id, cat); },
    onPickPreset: (id, i, cat) => { closeLibraryWindow(); opts.onPickPreset(id, i, cat); },
  });
  n.textContent = `${liveCats().reduce((k, c) => k + c.props.length, 0)} props in ${liveCats().length} categories`;
  box.append(hd, br.el);
  win.appendChild(box);
  win.addEventListener("pointerdown", (e) => { if (e.target === win) closeLibraryWindow(); });
  win.addEventListener("wheel", (e) => e.stopPropagation(), { passive: true });
  x.addEventListener("click", closeLibraryWindow);
  win._esc = (e) => { if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); closeLibraryWindow(); } };
  document.addEventListener("keydown", win._esc, true);
  document.body.appendChild(win);
  _win = win;
  if (opts.query) { br.input.value = opts.query; br.redraw(); }
  setTimeout(() => br.input.focus({ preventScroll: true }), 30);
  return br;
}
