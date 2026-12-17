// Palette Pixaroma: the node face. One DOM widget, both renderers (nodes2-preview-fill.md: the root only fills, the
// layout is on an absolute inner layer). The color rows share the free height, so a taller node = bigger swatches.
import { textSize } from "../shared/text_size.mjs";
import { ACC } from "../shared/node_settings.mjs";
import { MIN_COLORS, MAX_COLORS, shareText } from "./state.mjs";

export const FACE_MIN_H = 250;   // Lock (the taller mode) with two rows still readable
const CSS = `
.pix-plt-inner{position:absolute;inset:0;display:flex;flex-direction:column;gap:6px;font-family:inherit;font-size:11px;
  color:#ccc;box-sizing:border-box;container-type:inline-size}
[data-testid="app-mode-widget-item"] .pix-plt-inner{position:relative;inset:auto;min-height:420px}
.pix-plt-seg{flex:0 0 auto;display:flex;gap:3px;padding:3px;background:rgba(0,0,0,.25);border-radius:4px;min-width:0}
.pix-plt-seg button{flex:1 1 0;min-width:0;height:22px;padding:0 4px;border:0;border-radius:3px;background:transparent;
  color:#aaa;font:inherit;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pix-plt-seg button:hover{background:rgba(255,255,255,.08);color:#ddd}
.pix-plt-seg button.is-on,.pix-plt-seg button.is-on:hover{background:${ACC};color:#fff}
.pix-plt-seg button:disabled,.pix-plt-seg button:disabled:hover{opacity:.4;cursor:default;background:transparent;color:#aaa}
.pix-plt-ctl{flex:0 0 24px;display:flex;align-items:center;gap:10px;min-width:0}
.pix-plt-ctl > span{flex:0 0 46px;color:#ccc}
.pix-plt-ctl .pix-plt-seg{flex:1 1 0;padding:1px 2px}
.pix-plt-ctl input[type=range]{flex:1 1 0;min-width:0;height:16px;margin:0;accent-color:${ACC};cursor:pointer}
.pix-plt-num{flex:0 0 40px;width:40px;height:22px;box-sizing:border-box;padding:0 2px;background:#1d1d1d;border:1px solid #444;
  border-radius:4px;color:#e0e0e0;font:inherit;text-align:center;outline:none}
.pix-plt-ta{flex:0 0 52px;width:100%;box-sizing:border-box;margin:0;padding:6px 8px;resize:none;background:#1d1d1d;
  border:1px solid #444;border-radius:4px;color:#e0e0e0;font-family:monospace;font-size:${textSize(12)};line-height:1.35;
  outline:none;overflow-y:auto}
.pix-plt-ta::placeholder{color:#888}
.pix-plt-ta:disabled{opacity:.55}
.pix-plt-num:focus,.pix-plt-ta:focus{border-color:${ACC}}
.pix-plt-bar{flex:0 0 26px;display:flex;border-radius:4px;overflow:hidden;box-sizing:border-box;
  border:1px solid rgba(255,255,255,.15)}
.pix-plt-bar i{min-width:3px}
.pix-plt-list{flex:1 1 0;min-height:0;display:flex;flex-direction:column;gap:3px;overflow-y:auto}
.pix-plt-row{flex:1 0 22px;display:flex;align-items:center;gap:9px;box-sizing:border-box;width:100%;padding:0 8px 0 0;margin:0;
  background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:4px;overflow:hidden;
  color:#ddd;font:inherit;text-align:left;cursor:pointer}
.pix-plt-row:hover{border-color:${ACC}}
.pix-plt-row.is-flashing,.pix-plt-row.is-flashing:hover{border-color:#3ec371}
.pix-plt-chip{flex:0 0 44px;align-self:stretch}
.pix-plt-name{flex:1 1 0;min-width:0;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pix-plt-hex{flex:0 0 auto;font-family:monospace;font-size:12px;color:#ccc}
.pix-plt-pct{flex:0 0 30px;text-align:right;color:rgba(255,255,255,.75)}
/* Change colors: the row opens the color picker, the x beside it takes the change away */
div.pix-plt-row{padding:0;gap:0;cursor:default}
.pix-plt-open{flex:1 1 0;min-width:0;align-self:stretch;display:flex;align-items:center;gap:9px;padding:0;margin:0;border:0;
  background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.pix-plt-to{flex:0 0 44px;align-self:stretch;display:flex;align-items:center;justify-content:center;box-sizing:border-box;
  border-left:1px dashed rgba(255,255,255,.3);color:rgba(255,255,255,.65);font-size:14px}
.pix-plt-to.is-set{border-left-style:solid}
.pix-plt-x{flex:0 0 24px;align-self:stretch;padding:0;margin:0;border:0;background:transparent;color:#aaa;font:inherit;
  font-size:13px;cursor:pointer}
.pix-plt-x:hover{background:${ACC};color:#fff}
.pix-plt-row.is-away{opacity:.6}
.is-stale > .pix-plt-bar,.is-stale > .pix-plt-list{opacity:.5}
.pix-plt-empty{flex:1 1 0;min-height:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:8px 12px;
  box-sizing:border-box;line-height:1.4;color:rgba(255,255,255,.65);background:rgba(0,0,0,.18);border-radius:4px;overflow:hidden}
.pix-plt-btns{flex:0 0 24px;display:flex;gap:6px}
.pix-plt-btns button{flex:1 1 0;min-width:0;height:24px;box-sizing:border-box;padding:0 4px;border-radius:4px;
  border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.05);color:#ccc;font:inherit;cursor:pointer;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;user-select:none}
.pix-plt-btns button:hover{background:${ACC};border-color:${ACC};color:#fff}
.pix-plt-btns button:disabled,.pix-plt-btns button:disabled:hover{opacity:.4;cursor:default;color:#ccc;
  background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.18)}
.pix-plt-btns button.is-flashing,.pix-plt-btns button.is-flashing:hover{background:#3ec371;border-color:#3ec371;color:#fff}
/* a light ComfyUI palette (js/shared/light_theme.mjs sets the class). :where adds no weight: hover / on states still win */
:where(html.pix-light) .pix-plt-inner,:where(html.pix-light) .pix-plt-ctl > span{color:#2e2e2e}
:where(html.pix-light) .pix-plt-seg{background:rgba(255,255,255,.35)}
:where(html.pix-light) .pix-plt-seg button,:where(html.pix-light) .pix-plt-seg button:not(.is-on):hover,:where(html.pix-light) .pix-plt-seg button:disabled{color:#2e2e2e}
:where(html.pix-light) .pix-plt-num,:where(html.pix-light) .pix-plt-ta{background:#fff;border-color:#b3b3b3;color:#1f1f1f}
:where(html.pix-light) .pix-plt-ta::placeholder{color:#767676}
:where(html.pix-light) .pix-plt-bar{border-color:rgba(0,0,0,.26)}
:where(html.pix-light) .pix-plt-row{background:rgba(255,255,255,.5);border-color:rgba(0,0,0,.14);color:#1f1f1f}
:where(html.pix-light) .pix-plt-hex,:where(html.pix-light) .pix-plt-pct{color:#2e2e2e}
:where(html.pix-light) .pix-plt-to{border-left-color:rgba(0,0,0,.35);color:#2e2e2e}
:where(html.pix-light) .pix-plt-x{color:#2e2e2e}
:where(html.pix-light) .pix-plt-empty{background:rgba(255,255,255,.35);color:#2e2e2e}
:where(html.pix-light) .pix-plt-btns button{background:rgba(255,255,255,.62);border-color:rgba(0,0,0,.26);color:#1f1f1f}
:where(html.pix-light) .pix-plt-btns button:disabled,:where(html.pix-light) .pix-plt-btns button:disabled:hover{background:rgba(255,255,255,.62);border-color:rgba(0,0,0,.26);color:#1f1f1f}
@container (max-width: 290px){ .pix-plt-long{display:none} }
/* narrow node (Nodes 2.0 goes down to 225 px): an @container block adds no weight, so it stays LAST */
@container (max-width: 250px){
  .pix-plt-chip,.pix-plt-to{flex-basis:26px}
  .pix-plt-open{gap:6px}
  .pix-plt-x{flex-basis:20px}
  .pix-plt-row{gap:6px;padding-right:6px}
  .pix-plt-pct{flex-basis:26px}
  .pix-plt-btns{gap:3px}
  .pix-plt-btns button{flex:1 1 auto;padding:0}
  .pix-plt-ctl .pix-plt-seg button{flex:1 1 auto;padding:0}
}
`;

export function injectCSS() {
  if (document.getElementById("pix-plt-css")) return;
  const s = document.createElement("style");
  s.id = "pix-plt-css";
  s.textContent = CSS;
  document.head.appendChild(s);
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function button(text, title) {
  const b = el("button", "", text);
  b.type = "button";
  b.title = title;
  return b;
}

function slider(label, min, max, title) {
  const row = el("div", "pix-plt-ctl");
  const range = el("input");
  Object.assign(range, { type: "range", min, max, step: 1, title });
  range.setAttribute("aria-label", label);
  const num = el("input", "pix-plt-num");
  Object.assign(num, { type: "text", inputMode: "numeric", title });
  num.setAttribute("aria-label", `${label}, typed`);
  row.append(el("span", "", label), range, num);
  return { row, range, num };
}

export function buildFace() {
  const root = el("div", "pix-plt-root");
  root.style.cssText = "position:relative;width:100%;flex:1 1 0;min-height:0;box-sizing:border-box;";
  const inner = el("div", "pix-plt-inner");
  const modes = el("div", "pix-plt-seg");
  const modeButton = (word, title) => {
    const b = button(word, title);
    b.append(el("span", "pix-plt-long", " colors"));
    b.setAttribute("aria-label", `${word} colors`);
    return b;
  };
  const find = modeButton("Find", "Find the main colors of the picture");
  const change = modeButton("Change", "Change single colors of the picture, the rest stays as it is");
  const lock = modeButton("Lock", "Move the whole picture to the colors you type or wire in");
  modes.append(find, change, lock);
  const count = slider("Colors", MIN_COLORS, MAX_COLORS, "How many main colors to look for. A picture with fewer colors shows fewer.");
  const ta = el("textarea", "pix-plt-ta");
  ta.setAttribute("aria-label", "Your colors, hex codes");
  ta.spellcheck = false;
  const bar = el("div", "pix-plt-bar");
  const list = el("div", "pix-plt-list");
  const empty = el("div", "pix-plt-empty");
  const looks = el("div", "pix-plt-ctl");
  const lookSeg = el("div", "pix-plt-seg");
  const shade = button("Keep shading", "Every area goes to one of your colors and keeps its light and shade");
  const flat = button("Flat colors", "Only your exact colors, with hard edges. For print separations, cutting and pixel work");
  lookSeg.append(shade, flat);
  looks.append(el("span", "", "Look"), lookSeg);
  const strength = slider("Strength", 0, 100, "100 = fully your colors, 0 = the picture as it came in");
  const reach = slider("Reach", 0, 100, "How far a change spreads. 0 = only this color, 30 = its lighter and darker shades too, "
    + "100 = also pale reflections of it");
  const clearRow = el("div", "pix-plt-btns");
  const clear = button("Clear changes", "Take all the color changes away");
  clearRow.append(clear);
  const btns = el("div", "pix-plt-btns");
  const copyHex = button("Copy hex", "Copy all the hex codes");
  const copyNames = button("Copy names", "Copy the color names, ready for a prompt");
  const use = button("Lock to these", "Switch to Lock colors with this palette");
  btns.append(copyHex, copyNames, use);
  inner.append(modes, count.row, ta, bar, list, empty, looks, strength.row, reach.row, btns, clearRow);
  root.append(inner);
  return { root, inner, find, change, reach, clear, clearRow, lock, count, ta, bar, list, empty, looks, shade, flat, strength, btns, copyHex, copyNames, use };
}

function paintBar(ui, colors, stale) {
  ui.inner.classList.toggle("is-stale", !!stale);
  ui.bar.title = stale ? "From the last Run. Run again to update." : "How much of the picture each color fills";
  ui.bar.replaceChildren(...colors.filter((c) => c[2] == null || c[2] > 0).map(([hex, , share]) => {
    const i = el("i");
    i.style.background = hex;
    i.style.flex = `${share == null ? 1 : share * 1000} 1 0px`;
    return i;
  }));
}

export function paintColors(ui, colors, stale) {
  paintBar(ui, colors, stale);
  ui.list.replaceChildren(...colors.map(([hex, name, share]) => {
    const row = el("button", "pix-plt-row");
    row.type = "button";
    row.dataset.hex = hex;
    row.title = `Copy ${hex}${name ? `\n${name}` : ""}`;
    row.setAttribute("aria-label", `Copy ${hex}${name ? `, ${name}` : ""}`);
    const chip = el("span", "pix-plt-chip");
    chip.style.background = hex;
    row.append(chip, el("span", "pix-plt-name", name), el("span", "pix-plt-hex", hex), el("span", "pix-plt-pct", shareText(share)));
    return row;
  }));
}

// rows = changeRows(node). The old color on the left, the new one on the right.
export function paintChanges(ui, rows, stale) {
  paintBar(ui, rows.filter((r) => !r.away).map((r) => [r.to || r.hex, r.name, r.share]), stale);
  ui.list.replaceChildren(...rows.map((r) => {
    const row = el("div", `pix-plt-row${r.away ? " is-away" : ""}`);
    const open = el("button", "pix-plt-open");
    open.type = "button";
    open.dataset.from = r.from;
    const what = r.to ? `${r.name} ${r.from}, changed to ${r.to}` : `${r.name} ${r.from}`;
    open.title = r.to ? `${r.from} becomes ${r.to}. Click to pick another color` : `Change ${r.from} (${r.name})`;
    open.setAttribute("aria-label", `${what}. Pick a new color`);
    const chip = el("span", "pix-plt-chip");
    chip.style.background = r.hex;
    const to = el("span", `pix-plt-to${r.to ? " is-set" : ""}`, r.to ? "" : "+");
    if (r.to) to.style.background = r.to;
    open.append(chip, el("span", "pix-plt-name", r.name), el("span", "pix-plt-hex", r.to || r.hex), to);
    row.append(open);
    if (r.to) {
      const x = el("button", "pix-plt-x", "\u2715");
      x.type = "button";
      x.dataset.drop = r.from;
      x.title = "Keep the old color";
      x.setAttribute("aria-label", `Keep the old color ${r.from}`);
      row.append(x);
    }
    return row;
  }));
}

export function flash(btn) {
  clearTimeout(btn._pixFlashT);
  btn.classList.add("is-flashing");
  btn._pixFlashT = setTimeout(() => btn.classList.remove("is-flashing"), 700);
}

// "Copied!" is as long as a hex code in the same monospace font, so the row does not move.
export function flashRow(row) {
  const hex = row.querySelector(".pix-plt-hex");
  flash(row);
  hex.textContent = "Copied!";
  clearTimeout(row._pixBackT);
  row._pixBackT = setTimeout(() => { hex.textContent = row.dataset.hex; }, 700);
}
