// Prompt Presets: the dark dropdown list (UI#14: never a <select>), with an optional filter box.
// Body-level, sized and placed by placeZoomedPopup (UI#27), closes on outside pointerdown (capture
// phase: LiteGraph eats mousedown, UI#14), on a wheel outside it, and on Esc.
import { placeZoomedPopup } from "../shared/index.mjs";
import { passComfyShortcut } from "../shared/text_shortcuts.mjs";

let open = null;

export function closePopup() {
  if (!open) return;
  const o = open;
  open = null;
  window.removeEventListener("pointerdown", o.onDown, true);
  window.removeEventListener("wheel", o.onWheel, true);
  window.removeEventListener("keydown", o.onKey, true);
  // An outside search box (the face's band) outlives the list: take our listeners off it
  o.q?.removeEventListener("input", o.onInput);
  o.q?.removeEventListener("keydown", o.onQKey);
  o.pop.remove();
  o.onClose?.();
}

export function isPopupOpenFor(anchor) { return !!open && open.anchor === anchor; }

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// items(query) -> [{id, label, sub, dot: "ours"|"mine"|"edited", header: true, disabled}]
// input: an <input> OUTSIDE the list that filters it (the face's search band); it keeps the focus and the
// typing, the list only listens to it while open.
export function openPopup(anchor, { items, current, onPick, filter = false, placeholder = "Filter", onClose, input = null }) {
  if (isPopupOpenFor(anchor)) { closePopup(); return; }
  closePopup();
  const pop = document.createElement("div");
  pop.className = "pix-presets-pop";
  pop.innerHTML = (filter && !input ? `<input class="pix-presets-pop-q" type="text" spellcheck="false" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}">` : "")
    + `<div class="pix-presets-pop-list" role="listbox"></div>`;
  document.body.appendChild(pop);
  const q = input || pop.querySelector(".pix-presets-pop-q");
  const listEl = pop.querySelector(".pix-presets-pop-list");
  let rows = [];
  let active = -1;

  const render = () => {
    const list = items(q ? q.value.trim() : "");
    rows = [];
    listEl.innerHTML = list.length ? list.map((it, i) => {
      if (it.header) return `<div class="pix-presets-pop-h${it.label === "Pixaroma" ? " is-own" : ""}">${esc(it.label)}</div>`;
      const cls = ["pix-presets-pop-i"];
      if (it.id === current) cls.push("is-current");
      if (it.disabled) cls.push("is-disabled");
      const dot = it.dot ? `<span class="pix-presets-dot is-${it.dot}" aria-hidden="true"></span>` : "";
      return `<div class="${cls.join(" ")}" data-i="${i}" role="option">${dot}<span class="pix-presets-pop-l">${esc(it.label)}</span>`
        + (it.sub ? `<span class="pix-presets-pop-s">${esc(it.sub)}</span>` : "") + `</div>`;
    }).join("") : `<div class="pix-presets-pop-empty">Nothing found</div>`;
    for (const el of listEl.querySelectorAll(".pix-presets-pop-i")) {
      const it = list[+el.dataset.i];
      if (!it.disabled) rows.push({ el, it });
    }
    active = rows.findIndex((r) => r.it.id === current);
    if (active < 0 && q && q.value.trim()) active = 0;
    mark();
  };
  const mark = () => {
    rows.forEach((r, i) => r.el.classList.toggle("is-active", i === active));
    rows[active]?.el.scrollIntoView({ block: "nearest" });
  };
  const pick = (it) => { closePopup(); onPick(it); };

  listEl.addEventListener("click", (e) => {
    const el = e.target.closest(".pix-presets-pop-i");
    if (!el || el.classList.contains("is-disabled")) return;
    const r = rows.find((x) => x.el === el);
    if (r) pick(r.it);
  });
  const onInput = () => { render(); placeZoomedPopup(pop, anchor, { baseMaxWidthPx: 460, baseMaxHeightPx: 420 }); };
  const onQKey = (e) => {
    if (passComfyShortcut(e, q)) return;
    e.stopPropagation();
    if (e.key === "ArrowDown") { active = Math.min(rows.length - 1, active + 1); mark(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { active = Math.max(0, active - 1); mark(); e.preventDefault(); }
    else if (e.key === "Enter") { if (rows[active]) pick(rows[active].it); e.preventDefault(); }
    else if (e.key === "Escape") { closePopup(); e.preventDefault(); }
  };
  if (q) {
    q.addEventListener("input", onInput);
    q.addEventListener("keydown", onQKey);
  }
  const onDown = (e) => { if (!pop.contains(e.target) && !anchor.contains(e.target)) closePopup(); };
  const onWheel = (e) => { if (!pop.contains(e.target)) closePopup(); };
  const onKey = (e) => { if (e.key === "Escape") { closePopup(); e.stopPropagation(); } };
  open = { pop, anchor, onDown, onWheel, onKey, onClose, q, onInput, onQKey };
  window.addEventListener("pointerdown", onDown, true);
  window.addEventListener("wheel", onWheel, true);
  window.addEventListener("keydown", onKey, true);
  render();
  placeZoomedPopup(pop, anchor, { baseMaxWidthPx: 460, baseMaxHeightPx: 420, minWidthPx: 220 });
  if (q) q.focus();
  rows[active]?.el.scrollIntoView({ block: "center" });
}

export const POPUP_CSS = `
.pix-presets-pop{position:fixed;z-index:10050;background:#181818;border:1px solid #555;border-radius:6px;
  box-shadow:0 8px 24px rgba(0,0,0,.55);display:flex;flex-direction:column;max-height:420px;overflow:hidden;
  font-family:'Segoe UI',system-ui,sans-serif;color:#ddd;box-sizing:border-box}
.pix-presets-pop-q{margin:6px;padding:5px 8px;background:#1d1d1d;border:1px solid #444;border-radius:4px;color:#e0e0e0;
  font:inherit;outline:none;min-width:0}
.pix-presets-pop-q:focus{border-color:var(--pix-presets-acc,#f66744)}
.pix-presets-pop-list{overflow-y:auto;flex:1 1 auto;min-height:0}
.pix-presets-pop-h{padding:7px 10px 3px;font-size:.85em;color:#888;text-transform:uppercase;letter-spacing:.04em}
.pix-presets-pop-h.is-own{color:var(--pix-presets-acc,#f66744);font-weight:600}
.pix-presets-pop-i{display:flex;align-items:center;gap:7px;padding:5px 10px;border-top:1px solid #2a2a2a;cursor:pointer;
  white-space:nowrap}
.pix-presets-pop-i:hover,.pix-presets-pop-i.is-active{background:#2a2a2a}
.pix-presets-pop-i.is-current .pix-presets-pop-l{color:var(--pix-presets-acc,#f66744);font-weight:600}
.pix-presets-pop-i.is-disabled{opacity:.45;cursor:default}
.pix-presets-pop-l{flex:1 1 auto;overflow:hidden;text-overflow:ellipsis}
.pix-presets-pop-s{flex:0 0 auto;color:#888;font-size:.88em}
.pix-presets-pop-empty{padding:10px;color:#888}
.pix-presets-dot{width:7px;height:7px;border-radius:50%;flex:0 0 auto;background:#f66744}
.pix-presets-dot.is-mine{background:#9a9a9a}
.pix-presets-dot.is-edited{background:transparent;border:2px solid #f66744;width:5px;height:5px}
`;
