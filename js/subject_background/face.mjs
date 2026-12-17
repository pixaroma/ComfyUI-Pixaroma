// Subject and Background: the node face. ONE DOM widget, both renderers; the two boxes share the body and grow with
// the node. Tokens: the pixaroma-ui skill; the buttons look like the ones on Prompt Presets.
import { textSize } from "../shared/text_size.mjs";

// Both blocks at their smallest (a name row + one line of text each), all of it BELOW the output dots (the user,
// 2026-12-17: two identical blocks, no staircase). Keep it 130: nodes saved with the first layout must still fit.
export const WIDGET_MIN_H = 130;

const A = "var(--pix-acc,#f66744)";
const CSS = `
.pix-sbg-root{box-sizing:border-box;width:100%;height:100%;min-height:0;display:flex;flex-direction:column;
  padding:0 8px;font-family:inherit;font-size:11px;color:#ccc;overflow:visible;clip-path:inset(-8px 0 0 0)}
/* the free space under the last box: it gives way first on the smallest node */
.pix-sbg-root::after{content:"";flex:0 1 8px;min-height:0}
.pix-sbg-row{display:flex;align-items:center;gap:4px;height:22px;flex:0 0 auto;margin-bottom:3px}
.pix-sbg-ta + .pix-sbg-row{margin-top:6px}
/* Classic puts 10 px of margin above a widget: take 8 back, so the gap under the outputs looks like the one between the
   two blocks (the user, 12-17). Nodes 2.0 is already that close. */
.pix-sbg-row:first-child{margin-top:-8px}
.lg-node .pix-sbg-row:first-child,[data-testid="app-mode-widget-item"] .pix-sbg-row:first-child{margin-top:0}
.pix-sbg-name{flex:1 1 auto;min-width:0;color:#ccc;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pix-sbg-ta{display:block;flex:1 1 0;min-height:26px;width:100%;box-sizing:border-box;margin:0;padding:4px 7px;resize:none;
  background:#1d1d1d;border:1px solid #444;border-radius:4px;color:#e0e0e0;font-family:inherit;font-size:${textSize(12)};
  line-height:1.35;outline:none;overflow-y:auto}
.pix-sbg-ta:focus{border-color:${A}}
.pix-sbg-ta::placeholder{color:#888}
[data-testid="app-mode-widget-item"] .pix-sbg-ta{flex:0 0 auto;min-height:64px}
.pix-sbg-btn{flex:0 0 auto;width:24px;height:22px;padding:0;display:inline-flex;align-items:center;justify-content:center;
  border:1px solid #444;background:#1d1d1d;border-radius:4px;cursor:pointer;font-size:12px;line-height:1}
.pix-sbg-btn.is-copy{color:#aaa}
.pix-sbg-btn.is-copy:hover{border-color:${A};color:#ddd}
.pix-sbg-btn.is-paste{color:#3ec371}
.pix-sbg-btn.is-paste:hover{border-color:#3ec371}
.pix-sbg-btn.is-clear{color:#e06c6c;font-size:14px}
.pix-sbg-btn.is-clear:hover{border-color:#e06c6c}
.pix-sbg-btn:disabled,.pix-sbg-btn:disabled:hover{opacity:.4;cursor:default;border-color:#444;color:#aaa}
.pix-sbg-btn.is-flashing,.pix-sbg-btn.is-flashing:hover{background:#3ec371;border-color:#3ec371;color:#fff}
`;

let cssDone = false;
export function injectCSS() {
  if (cssDone) return;
  cssDone = true;
  const s = document.createElement("style");
  s.id = "pix-sbg-css";
  s.textContent = CSS;
  document.head.appendChild(s);
}

const COPY_SVG = `<svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><rect x="5.4" y="5.4" width="8.6" height="8.6" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10.6 2.9a1.6 1.6 0 0 0-1.5-1H3.6A1.6 1.6 0 0 0 2 3.5V9a1.6 1.6 0 0 0 1 1.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`;
const PASTE_SVG = `<svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><rect x="2.8" y="3" width="10.4" height="11.6" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="5.3" y="1.4" width="5.4" height="3.2" rx="1" fill="currentColor"/></svg>`;

function button(cls, title, aria, html) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "pix-sbg-btn " + cls;
  b.title = title;
  b.setAttribute("aria-label", aria);
  b.innerHTML = html;
  return b;
}

function box(label, hint) {
  const row = document.createElement("div");
  row.className = "pix-sbg-row";
  const name = document.createElement("span");
  name.className = "pix-sbg-name";
  name.textContent = label;
  const copy = button("is-copy", "Copy the text", "Copy " + label, COPY_SVG);
  const paste = button("is-paste", "Replace the text with what you copied", "Paste into " + label, PASTE_SVG);
  const clear = button("is-clear", "Empty the box", "Clear " + label, "×");
  row.append(name, copy, paste, clear);
  const ta = document.createElement("textarea");
  ta.className = "pix-sbg-ta";
  ta.placeholder = hint;
  ta.setAttribute("aria-label", label);
  return { row, ta, copy, paste, clear };
}

export function buildFace() {
  const root = document.createElement("div");
  root.className = "pix-sbg-root";
  const boxes = {
    subject: box("Subject", "what the picture shows, for example: a red fox"),
    background: box("Background", "optional, for example: in a snowy forest, or: on a plain blue background"),
  };
  for (const b of Object.values(boxes)) root.append(b.row, b.ta);
  return { root, boxes };
}

export function flash(btn) {
  clearTimeout(btn._pixFlashT);
  btn.classList.add("is-flashing");
  btn._pixFlashT = setTimeout(() => btn.classList.remove("is-flashing"), 700);
}
