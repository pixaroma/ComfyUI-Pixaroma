// Props Pixaroma - the dark list popup (UI#14: never a native <select>), shared by the face and the editor.
// Closes on an outside pointerdown / wheel / Esc (capture phase, UI#14), follows the canvas zoom when it hangs off a
// node (placeZoomedPopup, UI#27), and keeps ONE popup open at a time.
import { placeZoomedPopup } from "../shared/popup_zoom.mjs";
import { ACC } from "../shared/node_settings.mjs";

let _cssDone = false;
function injectCSS() {
  if (_cssDone) return;
  _cssDone = true;
  const F = "ui-sans-serif,system-ui,sans-serif";
  const s = document.createElement("style");
  s.textContent = `
.pix-pps-pop{position:fixed;z-index:11600;background:#181818;border:1px solid #555;border-radius:6px;box-shadow:0 8px 24px rgba(0,0,0,.55);max-height:360px;overflow:auto;font-family:${F};padding:.25em 0;color:#ddd;}
.pix-pps-pop .sec{padding:.6em .9em .2em;color:#8a8a8a;font-size:.85em;letter-spacing:.3px;}
.pix-pps-pop .it{display:flex;align-items:center;gap:.8em;padding:.35em .9em .35em 1.3em;cursor:pointer;font-size:1em;color:#ddd;white-space:nowrap;}
.pix-pps-pop .it:hover,.pix-pps-pop .it:focus-visible{background:#2a2a2a;outline:none;}
.pix-pps-pop .it.on{color:${ACC};font-weight:600;}
.pix-pps-pop .it .c{margin-left:auto;color:#777;font-size:.85em;font-weight:400;}
.pix-pps-pop .it.add{color:#aaa;border-top:1px solid #2a2a2a;margin-top:.2em;padding-top:.5em;}
.pix-pps-pop .it .del{margin-left:auto;color:#777;padding:0 .3em;border-radius:3px;}
.pix-pps-pop .it .del:hover{color:#fff;background:#c0392b;}
.pix-pps-pop .savebar{display:flex;gap:.4em;padding:.4em .6em;border-top:1px solid #2a2a2a;}
.pix-pps-pop .savebar input{flex:1;min-width:8em;box-sizing:border-box;background:#1d1d1d;border:1px solid #444;border-radius:4px;color:#e0e0e0;font:1em ${F};padding:.3em .5em;outline:none;}
.pix-pps-pop .savebar input:focus{border-color:${ACC};}
.pix-pps-pop .savebar button{background:${ACC};border:1px solid ${ACC};border-radius:4px;color:#fff;font:600 1em ${F};padding:.3em .8em;cursor:pointer;}
.pix-pps-pop.mats{display:grid;grid-template-columns:repeat(5,auto);gap:.3em;padding:.5em;max-height:none;}
.pix-pps-pop.mats .mt{display:flex;flex-direction:column;align-items:center;gap:.2em;padding:.3em;border:1px solid transparent;border-radius:4px;background:none;color:#ccc;font:.9em ${F};cursor:pointer;width:6.4em;}
.pix-pps-pop.mats .mt img{width:4.6em;height:4.6em;border-radius:50%;}
.pix-pps-pop.mats .mt:hover{border-color:${ACC};}
.pix-pps-pop.mats .mt.on{border-color:${ACC};color:#fff;background:rgba(255,255,255,.05);}
`;
  document.head.appendChild(s);
}

let _pop = null;
export function closePopup() {
  try { _pop?.remove(); } catch (_e) { /* already gone */ }
  const was = _pop;
  _pop = null;
  document.removeEventListener("pointerdown", onOutside, true);
  document.removeEventListener("wheel", onWheelOutside, true);
  document.removeEventListener("keydown", onEsc, true);
  try { was?._pixOnClose?.(); } catch (_e) { /* the caller's own */ }
}
export const popupOpen = () => !!_pop;
export const popupFor = (anchor) => !!_pop && _pop._pixAnchor === anchor;
function onOutside(e) {
  if (!_pop || _pop.contains(e.target)) return;
  if (_pop._pixAnchor?.contains(e.target)) return;   // the anchor's own click closes it (a toggle)
  closePopup();
}
function onWheelOutside(e) { if (_pop && !_pop.contains(e.target)) closePopup(); }
function onEsc(e) { if (e.key === "Escape" && _pop) { e.stopPropagation(); e.preventDefault(); closePopup(); } }

/** Show `pop` (already filled) under `anchor`. zoomed: follow the canvas zoom (a node face); else plain 12px. */
export function showPopup(pop, anchor, { zoomed = true, minWidth = 200, maxHeight = 360, onClose = null } = {}) {
  injectCSS();
  closePopup();
  pop.classList.add("pix-pps-pop");
  pop._pixAnchor = anchor;
  pop._pixOnClose = onClose;
  document.body.appendChild(pop);
  _pop = pop;
  if (zoomed) placeZoomedPopup(pop, anchor, { baseFontPx: 12, minWidthPx: minWidth, baseMaxHeightPx: maxHeight });
  else {
    pop.style.fontSize = "12px";
    pop.style.minWidth = minWidth + "px";
    const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
    const up = r.bottom + 4 + h > vh - 8 && r.top - 4 - h >= 8;
    pop.style.left = Math.max(8, Math.min(r.left, vw - w - 8)) + "px";
    pop.style.top = (up ? r.top - 4 - h : Math.min(r.bottom + 4, vh - h - 8)) + "px";
  }
  setTimeout(() => {
    if (_pop !== pop) return;
    document.addEventListener("pointerdown", onOutside, true);
    document.addEventListener("wheel", onWheelOutside, true);
    document.addEventListener("keydown", onEsc, true);
  }, 0);
  return pop;
}

/** A list popup: groups = [{ title?, items: [{ label, count?, on?, add?, del?, onPick, onDelete? }] }]. */
export function listPopup(anchor, groups, opts = {}) {
  if (popupFor(anchor)) { closePopup(); return null; }
  const pop = document.createElement("div");
  pop.setAttribute("role", "listbox");
  let onEl = null;
  for (const g of groups) {
    if (g.title) { const h = document.createElement("div"); h.className = "sec"; h.textContent = g.title; pop.appendChild(h); }
    for (const it of g.items) {
      const row = document.createElement("div");
      row.className = "it" + (it.on ? " on" : "") + (it.add ? " add" : "");
      row.setAttribute("role", "option");
      row.tabIndex = 0;
      const lab = document.createElement("span"); lab.textContent = it.label; row.appendChild(lab);
      if (it.count != null) { const c = document.createElement("span"); c.className = "c"; c.textContent = String(it.count); row.appendChild(c); }
      if (it.onDelete) {
        const d = document.createElement("span"); d.className = "del"; d.textContent = "✕"; d.title = "Delete this preset";
        d.addEventListener("click", (e) => { e.stopPropagation(); closePopup(); it.onDelete(); });
        row.appendChild(d);
      }
      row.addEventListener("click", () => { if (!it.keepOpen) closePopup(); it.onPick?.(row); });
      row.addEventListener("keydown", (e) => { if (e.key === "Enter") row.click(); });
      pop.appendChild(row);
      if (it.on) onEl = row;
    }
  }
  showPopup(pop, anchor, opts);
  try { onEl?.scrollIntoView({ block: "nearest" }); } catch (_e) { /* old browser */ }
  return pop;
}
