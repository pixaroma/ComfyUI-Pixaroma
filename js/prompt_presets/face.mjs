// Prompt Presets: the node face. ONE DOM widget, both renderers. The fixed part is sized for up to three
// boxes; with fewer boxes the final-text preview takes the extra room (the space goes somewhere useful,
// new-node skill 3.3). Design tokens: the pixaroma-ui skill (22 px controls, 4 px radius, #1d1d1d / #444
// idle, accent border on hover, accent fill when selected; accent from --pix-acc, never typed).
import { textSize } from "../shared/text_size.mjs";
import { POPUP_CSS } from "./popup.mjs";

// Body height the face needs with three boxes (measured, UI#39) + 30 px so a fresh node shows the WHOLE prompt of
// 99 % of the presets (7 lines at the default width; measured 12-15 over 610 presets: 95 % need 6, the longest 7).
export const WIDGET_MIN_H = 330;

let cssDone = false;
export function injectCSS() {
  if (cssDone) return;
  cssDone = true;
  const s = document.createElement("style");
  s.id = "pix-presets-css";
  s.textContent = FACE_CSS + POPUP_CSS;
  document.head.appendChild(s);
}

const A = "var(--pix-acc,#f66744)";
const FACE_CSS = `
.pix-presets-root{position:relative;box-sizing:border-box;width:100%;height:100%;display:flex;flex-direction:column;gap:6px;
  padding:6px 8px 8px;font-family:inherit;font-size:11px;color:#ccc;overflow:visible;clip-path:inset(-48px 0 0 0);min-height:0}
.pix-presets-root > *{flex-shrink:0}
/* The search box floats up into the empty slot band, level with the name output (UI#39): its centre is 22 px
   above the face in Classic, 14 px in Nodes 2.0 (measured 12-15). The root clips only BELOW and at the sides
   (clip-path, not overflow) so the band can stick out above it. It starts right of the background input's name
   (12-17; the box sits on that row). App mode lays it out in flow at the top. */
.pix-presets-band{position:absolute;left:92px;right:64px;top:-33px;z-index:3;display:flex}
.lg-node .pix-presets-band{top:-25px}
[data-testid="app-mode-widget-item"] .pix-presets-band{position:static}
/* The Category row moves up under the search box so the gap between them is the normal 6 px row gap (measured 12-15:
   17 px in Classic, 9 px in Nodes 2.0; the user: too much space). The face never grows: the preview takes the room. */
.pix-presets-r1{margin-top:-11px}
.lg-node .pix-presets-r1{margin-top:-3px}
[data-testid="app-mode-widget-item"] .pix-presets-r1{margin-top:0}
.pix-presets-q{flex:1 1 auto;min-width:0;height:22px;box-sizing:border-box;display:flex;align-items:center;gap:6px;
  padding:0 8px;background:#1d1d1d;border:1px solid #444;border-radius:4px;cursor:text}
.pix-presets-q:focus-within{border-color:${A}}
.pix-presets-q-ic{flex:0 0 auto;color:${A};font-size:12px;line-height:1}
.pix-presets-q input{flex:1 1 auto;width:0;min-width:0;height:100%;margin:0;padding:0;background:none;border:0;outline:none;
  color:#e0e0e0;font-family:inherit;font-size:min(15px, ${textSize(11)})}
.pix-presets-q input::placeholder{color:#888}
.pix-presets-q input:placeholder-shown{text-overflow:ellipsis}
.pix-presets-row{display:flex;gap:4px;align-items:center;min-width:0}
.pix-presets-combo{flex:1 1 auto;min-width:0;height:22px;box-sizing:border-box;display:flex;align-items:center;gap:6px;
  padding:0 8px;background:#1d1d1d;border:1px solid #444;border-radius:4px;color:#ddd;cursor:pointer;user-select:none}
.pix-presets-combo:hover{border-color:${A}}
.pix-presets-combo-l{flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pix-presets-combo-a{flex:0 0 auto;font-size:9px;color:#aaa}
.pix-presets-rnd{display:none;flex:0 0 auto;color:${A};line-height:0}
.pix-presets-rnd svg{width:13px;height:13px}
.pix-presets-combo.is-random .pix-presets-rnd{display:inline-flex}
.pix-presets-combo.is-random .pix-presets-dot{display:none}
.pix-presets-btn{height:22px;min-width:24px;box-sizing:border-box;padding:0 8px;display:inline-flex;align-items:center;
  justify-content:center;gap:4px;background:#1d1d1d;border:1px solid #444;border-radius:4px;color:#aaa;cursor:pointer;
  user-select:none;font:inherit;white-space:nowrap}
.pix-presets-btn:hover{border-color:${A};color:#ddd}
.pix-presets-btn.is-on{color:${A}}
/* a toggle that is ON (the Mix with dice): accent fill, white glyph (UI#13 selected) */
.pix-presets-btn.is-sel{background:${A};border-color:${A};color:#fff}
.pix-presets-btn.is-flashing{background:#3ec371;border-color:#3ec371;color:#fff}
.pix-presets-btn:disabled{opacity:.4;cursor:default;border-color:#444;color:#aaa}
.pix-presets-icon{padding:0;width:24px;font-size:13px}
/* Mix with: a quiet dashed button, then the second style's own row (12-17, the user's mock-up) */
.pix-presets-mix[hidden],.pix-presets-mixadd[hidden]{display:none}
.pix-presets-mixadd{flex:1 1 auto;min-width:0;border-style:dashed;overflow:hidden;text-overflow:ellipsis}
.pix-presets-mixlab{flex:0 0 auto;color:${A};font-weight:600;white-space:nowrap}
.pix-presets-mix{display:flex;gap:4px;align-items:center;flex:1 1 auto;min-width:0}
.pix-presets-mix.is-off .pix-presets-mixlab{color:#999}
.pix-presets-mix.is-off .pix-presets-combo-l{color:#999;font-style:italic}
/* Edit mode never mixes (12-19): the whole row greys out and takes no clicks; the row's own title says why. The
   buttons are disabled too (keyboard), but the row's opacity is the only dimming. */
.pix-presets-mix.is-edit{opacity:.45;cursor:default}
.pix-presets-mix.is-edit > *{pointer-events:none}
.pix-presets-mix.is-edit .pix-presets-btn:disabled{opacity:1}
.pix-presets-mid{display:flex;gap:8px;min-width:0}
.pix-presets-pic{flex:0 0 auto;width:96px;height:96px;border-radius:4px;overflow:hidden;background:rgba(0,0,0,.25);
  border:1px solid rgba(255,255,255,.12);cursor:zoom-in;display:flex;align-items:center;justify-content:center;
  color:#777;font-size:10px;text-align:center;line-height:1.3;box-sizing:border-box}
.pix-presets-pic,.pix-presets-big-two{position:relative}
.pix-presets-pic img{width:100%;height:100%;object-fit:cover;display:block}
/* two styles: the picture is cut on the diagonal, the first one left, the second right */
.pix-presets-pic img.is-second,.pix-presets-big-two img.is-second{position:absolute;inset:0;clip-path:polygon(100% 0,100% 100%,0 100%)}
.pix-presets-side{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:4px}
.pix-presets-seg{display:flex;background:rgba(0,0,0,.25);border-radius:4px;padding:1px;gap:1px;height:22px;box-sizing:border-box}
.pix-presets-seg button{flex:1 1 0;min-width:0;border:0;background:transparent;color:#aaa;border-radius:3px;font:inherit;
  cursor:pointer;padding:0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pix-presets-seg button:hover{background:rgba(255,255,255,.08);color:#ddd}
.pix-presets-seg button.is-sel{background:${A};color:#fff}
.pix-presets-seg button:disabled{opacity:.35;cursor:default;background:transparent;color:#aaa}
/* The boxes: a grid so the label column is as wide as the LONGEST label (no dead gap after "Subject", 12-15)
   and every box starts on one line. A row is display:contents so its three parts are the grid's cells. */
/* One line of a box: 14 px at ComfyUI's normal text size and taller with a bigger one, or the lines run into each other
   (YouTube EP48, 12-23). cap = the tallest line this node has room for (fitRest): the text stops growing there. */
.pix-presets-fields{--pix-presets-fs:min(${textSize(11)}, var(--pix-presets-cap, 14px) * 11 / 14);
  --pix-presets-line:max(14px, min(${textSize(14)}, var(--pix-presets-cap, 14px)));
  display:grid;grid-template-columns:max-content minmax(0,1fr) auto;column-gap:6px;row-gap:4px;
  align-items:center;min-height:0}
.pix-presets-field{display:contents}
.pix-presets-flabel{max-width:96px;color:#aaa;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pix-presets-fcell{position:relative;height:calc(var(--pix-presets-line) + 8px);min-width:0}
/* One line at rest; while you type in it, it opens DOWN over the rows below (up to 5 lines) so a long subject is
   easy to read and select, and closes on blur: the node never grows (UI#39). Newlines are not allowed in it. */
.pix-presets-finput{position:absolute;left:0;top:0;width:100%;height:100%;box-sizing:border-box;margin:0;padding:3px 6px;
  resize:none;overflow:hidden;white-space:pre;line-height:var(--pix-presets-line);background:#1d1d1d;border:1px solid #444;border-radius:4px;
  color:#e0e0e0;font-family:inherit;font-size:var(--pix-presets-fs);outline:none}
.pix-presets-finput:focus{border-color:${A}}
.pix-presets-finput.is-open{z-index:6;white-space:pre-wrap;word-break:break-word;overflow-y:auto;
  box-shadow:0 6px 18px rgba(0,0,0,.55)}
.pix-presets-finput:disabled{color:#888;font-style:italic}
.pix-presets-fbtns{display:flex;gap:4px}
.pix-presets-freset{flex:0 0 auto;width:22px;height:22px;padding:0;display:inline-flex;align-items:center;
  justify-content:center;border:1px solid #444;background:#1d1d1d;color:#aaa;border-radius:4px;cursor:pointer;
  font-size:12px;line-height:1}
.pix-presets-freset:hover{border-color:${A};color:#ddd}
.pix-presets-freset:disabled{opacity:.4;cursor:default;border-color:#444;color:#aaa}
.pix-presets-freset.is-flashing{background:#3ec371;border-color:#3ec371;color:#fff}
.pix-presets-freset[hidden]{display:none}
/* The BIG boxes (the styles' Subject, 12-15, and Background, 12-17): each runs the full width under the picture and
   shows 2 lines; its name sits on top of the left column with the three buttons under it, so that column is exactly
   the box's height and no width is lost on the right. Other boxes keep one line each with the buttons on the right. */
/* Name and buttons share ONE cell (buttons 14 px down, under the name): with two grid rows a box taller than 36 px
   was spread over both rows and the grid grew 12 px past it (measured 12-15). */
.pix-presets-fields.is-big{display:flex;flex-direction:column;align-items:stretch;gap:6px}
.pix-presets-fields.is-big .pix-presets-field{display:grid;grid-template-columns:74px minmax(0,1fr);
  grid-template-areas:"l b";column-gap:6px;align-items:start}
.pix-presets-fields.is-big .pix-presets-flabel{grid-area:l;line-height:12px;max-width:none}
.pix-presets-fields.is-big .pix-presets-fcell{grid-area:b;height:36px}
.pix-presets-fields.is-big .pix-presets-fbtns{grid-area:l;margin-top:14px}
.pix-presets-fields.is-big .pix-presets-finput{white-space:pre-wrap;word-break:break-word}
/* A box holding more than it shows says so with a "..." at its end (the user 12-15: a longer subject did not
   show at all). A big box first grows with its text, 2 to 4 lines (fitRest), then gets the mark;
   the mark's bottom 3 px (+ rest: what is left under the last whole line) also hide the next line peeking into the
   padding. Under the open box (z-index 6). */
.pix-presets-fcell.is-more::after{content:"…";position:absolute;right:1px;top:1px;bottom:1px;width:max(34px, var(--pix-presets-fs) * 34 / 11);box-sizing:border-box;
  padding-right:6px;text-align:right;font-size:max(11px, var(--pix-presets-fs));line-height:calc(var(--pix-presets-line) + 4px);color:${A};font-weight:700;pointer-events:none;border-radius:0 3px 3px 0;
  background:linear-gradient(90deg,rgba(29,29,29,0),#1d1d1d 60%)}
.pix-presets-fields.is-big .pix-presets-fcell.is-more::after{--b:calc(3px + var(--pix-presets-rest, 0px));left:1px;top:auto;width:auto;
  height:calc(var(--pix-presets-line) + var(--b));line-height:var(--pix-presets-line);
  padding:0 6px var(--b) 0;border-radius:0 0 3px 3px;background:linear-gradient(#1d1d1d,#1d1d1d) bottom/100% var(--b) no-repeat,
  linear-gradient(90deg,rgba(29,29,29,0) calc(100% - max(46px, var(--pix-presets-fs) * 46 / 11)),
  #1d1d1d calc(100% - max(26px, var(--pix-presets-fs) * 26 / 11))) top/100% var(--pix-presets-line) no-repeat}
/* Paste green, clear red (the user 12-15: easier to tell apart); the example arrow stays grey. */
.pix-presets-freset.is-paste:not(:disabled):not(.is-flashing){color:#3ec371}
.pix-presets-freset.is-paste:not(:disabled):not(.is-flashing):hover{border-color:#3ec371}
.pix-presets-freset.is-clear:not(:disabled){color:#e06c6c;font-size:14px}
.pix-presets-freset.is-clear:not(:disabled):hover{border-color:#e06c6c}
/* A subject that comes from the wire says so in the accent colour, in the box and in the prompt text. */
.pix-presets-finput.is-wired:disabled{color:${A};font-style:normal;border-style:dashed;border-color:${A}}
.pix-presets-wired{color:${A}}
.pix-presets-works{color:#999;font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pix-presets-works.is-ok{color:#9fd8a8}
/* Random / All: what a Run does, in the green of "Works on", above the prompt itself */
.pix-presets-prev .pix-presets-note{display:block;margin-bottom:4px;color:#9fd8a8}
.pix-presets-best{color:#bbb;font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pix-presets-actions{display:flex;gap:4px;align-items:center;min-width:0}
/* Browse and Copy prompt share the row (the star stays square), so the row ends where the switches above and
   below it end (the user 12-15: empty room after Copy). A narrow side says just "Copy". */
.pix-presets-actions > .pix-presets-btn:not(.pix-presets-icon){flex:1 1 0;min-width:0}
.pix-presets-side{container-type:inline-size}
@container (max-width: 190px){.pix-presets-copy-more{display:none}}
.pix-presets-run{flex:0 0 auto}
.pix-presets-run button{flex:1 1 auto;padding:0 6px}
.pix-presets-upd{display:flex;align-items:center;gap:6px;padding:3px 6px;border-radius:4px;background:rgba(246,103,68,.12);
  border:1px solid rgba(246,103,68,.35);color:#ddd;font-size:10.5px}
.pix-presets-upd[hidden]{display:none}
.pix-presets-upd span{flex:1 1 auto}
/* The preview fills what is LEFT and scrolls (basis 0): with basis auto its text set the face height in Nodes 2.0,
   so a long subject grew the node (343 px, before 12-15) or, with the full-width box, ran past its frame. App mode
   lays the face out in flow, so there it keeps its full text height. */
[data-testid="app-mode-widget-item"] .pix-presets-root .pix-presets-prev{flex:1 1 auto !important}
.pix-presets-prev{flex:1 1 0 !important;min-height:28px;box-sizing:border-box;padding:5px 7px;background:#2d2d2d;
  border:1px solid #3a3a3a;border-radius:4px;color:#d8d8d8;font-family:monospace;font-size:${textSize(11)};
  line-height:1.35;overflow-y:auto;white-space:pre-wrap;word-break:break-word;user-select:text;cursor:text}
.pix-presets-prev.is-warn{color:#e0a060}
.pix-presets-big{position:fixed;inset:0;z-index:10040;background:rgba(0,0,0,.72);display:flex;align-items:center;
  justify-content:center}
.pix-presets-big-in{background:#1f1f1f;border:1px solid #444;border-radius:8px;box-shadow:0 18px 50px rgba(0,0,0,.6);
  padding:14px;display:flex;flex-direction:column;gap:10px;width:min(560px,92vw);max-height:92vh;box-sizing:border-box;
  font-family:'Segoe UI',system-ui,sans-serif;color:#ddd;font-size:13px}
.pix-presets-big-pic{width:100%;aspect-ratio:1;max-height:60vh;object-fit:contain;background:#111;border-radius:6px}
.pix-presets-big-t{font-weight:600;font-size:15px}
.pix-presets-big-c{color:#999;font-size:12px}
.pix-presets-big-x{white-space:pre-wrap;font-family:monospace;font-size:12px;background:#2d2d2d;border:1px solid #3a3a3a;
  border-radius:4px;padding:8px;max-height:24vh;overflow:auto;user-select:text}
.pix-presets-big-b{display:flex;gap:8px;justify-content:flex-end}
.pix-presets-big-b button{height:28px;min-width:86px;box-sizing:border-box;border-radius:4px;border:1px solid #555;
  background:#2a2a2a;color:#ddd;cursor:pointer;font:inherit}
.pix-presets-big-b button:hover{border-color:${A}}
.pix-presets-big-b button.is-primary{background:${A};border-color:${A};color:#fff}
.pix-presets-big-b button.is-flashing{background:#3ec371;border-color:#3ec371;color:#fff}
`;

export const PASTE_SVG = `<svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><rect x="2.8" y="3" width="10.4" height="11.6" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="5.3" y="1.4" width="5.4" height="3.2" rx="1" fill="currentColor"/></svg>`;
const SWAP_SVG = `<svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 14V2.5M1.8 5.7 5 2.5l3.2 3.2M11 2v11.5M7.8 10.3l3.2 3.2 3.2-3.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const DICE_SVG =`<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="5" cy="5" r="1.3" fill="currentColor"/><circle cx="11" cy="5" r="1.3" fill="currentColor"/><circle cx="8" cy="8" r="1.3" fill="currentColor"/><circle cx="5" cy="11" r="1.3" fill="currentColor"/><circle cx="11" cy="11" r="1.3" fill="currentColor"/></svg>`;

const h = (tag, cls, attrs = {}) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "text") el.textContent = v; else el.setAttribute(k, v);
  }
  return el;
};

export function buildFace() {
  const root = h("div", "pix-presets-root");
  const band = h("div", "pix-presets-band");
  const q = h("label", "pix-presets-q", { title: "Search every preset of every category by name or look (pencil, neon, film...)" });
  const qi = h("input", "", { type: "search", placeholder: "Search all: pencil, neon, film ...",
    "aria-label": "Search all presets", spellcheck: "false", autocomplete: "off" });
  q.append(h("span", "pix-presets-q-ic", { text: "⌕", "aria-hidden": "true" }), qi);
  band.append(q);
  const r1 = h("div", "pix-presets-row pix-presets-r1");
  const cat = h("div", "pix-presets-combo", { role: "button", tabindex: "0", title: "Category", "aria-label": "Category" });
  cat.append(h("span", "pix-presets-combo-l"), h("span", "pix-presets-combo-a", { text: "▼" }));
  r1.append(cat);

  const r2 = h("div", "pix-presets-row");
  const prev = h("button", "pix-presets-btn pix-presets-icon", { title: "Previous preset", "aria-label": "Previous preset", text: "◀" });
  const preset = h("div", "pix-presets-combo", { role: "button", tabindex: "0", title: "Preset (type to search every category)", "aria-label": "Preset" });
  // Run: Random shows a dice where the coloured dot is (the preset changes every Run). The old dice BUTTON beside
  // the arrows is gone (12-16, the user's plan): "random once, now" was easy to mix up with Run: Random.
  const rnd = h("span", "pix-presets-rnd", { "aria-hidden": "true" });
  rnd.innerHTML = DICE_SVG;
  preset.append(h("span", "pix-presets-dot"), rnd, h("span", "pix-presets-combo-l"), h("span", "pix-presets-combo-a", { text: "▼" }));
  const next = h("button", "pix-presets-btn pix-presets-icon", { title: "Next preset", "aria-label": "Next preset", text: "▶" });
  r2.append(prev, preset, next);

  const r3 = h("div", "pix-presets-row pix-presets-r3");
  const mixAdd = h("button", "pix-presets-btn pix-presets-mixadd", { text: "+ Mix with a second style" });
  const mix = h("div", "pix-presets-mix");
  const mixSel = h("div", "pix-presets-combo", { role: "button", tabindex: "0", "aria-label": "Second style" });
  const mixRnd = h("span", "pix-presets-rnd", { "aria-hidden": "true" });
  mixRnd.innerHTML = DICE_SVG;
  mixSel.append(h("span", "pix-presets-dot"), mixRnd, h("span", "pix-presets-combo-l"), h("span", "pix-presets-combo-a", { text: "▼" }));
  // The dice (12-18): a random second style on every Run, drawn from the category of the one picked
  const mixDice = h("button", "pix-presets-btn pix-presets-icon", { title: "Pick a random second style on every Run",
    "aria-label": "Random second style", "aria-pressed": "false" });
  mixDice.innerHTML = DICE_SVG;
  const mixSwap = h("button", "pix-presets-btn pix-presets-icon", { title: "Swap the two styles: the first one draws, the second gives colors and mood", "aria-label": "Swap the two styles" });
  mixSwap.innerHTML = SWAP_SVG;
  const mixX = h("button", "pix-presets-btn pix-presets-icon", { title: "Take the second style out", "aria-label": "Take the second style out", text: "×" });
  mix.append(h("span", "pix-presets-mixlab", { text: "Mix with" }), mixSel, mixDice, mixSwap, mixX);
  mix.hidden = true;
  r3.append(mixAdd, mix);

  const mid = h("div", "pix-presets-mid");
  const pic = h("div", "pix-presets-pic", { title: "Click for a big view with the full text", role: "button", "aria-label": "Big view" });
  const side = h("div", "pix-presets-side");
  const seg = h("div", "pix-presets-seg", { role: "group", "aria-label": "Mode" });
  const bT2i = h("button", "", { text: "Text to image", title: "Make a new picture from text" });
  const bEdit = h("button", "", { text: "Edit", title: "Change a picture you give an edit model (Klein, Qwen Edit, Kontext...)" });
  seg.append(bT2i, bEdit);
  const fields = h("div", "pix-presets-fields");
  const works = h("div", "pix-presets-works");
  const best = h("div", "pix-presets-best");   // "Best for people and animals": a style that needs a character
  best.hidden = true;

  // Browse / star / Copy and One / Random / All sit BESIDE the picture (12-15): the boxes take the full width
  // under it, so a long subject has room.
  const act = h("div", "pix-presets-actions");
  const browse = h("button", "pix-presets-btn", { text: "Browse", title: "Open the gallery: every preset with its picture, search, your own presets" });
  const fav = h("button", "pix-presets-btn pix-presets-icon", { title: "Add to Favorites", "aria-label": "Favorite", text: "☆" });
  const copy = h("button", "pix-presets-btn", { title: "Copy the finished prompt (for ChatGPT, Gemini or any other tool)", "aria-label": "Copy prompt" });
  copy.append("Copy", h("span", "pix-presets-copy-more", { text: "prompt" }));   // the button's 4px gap is the space
  const run = h("div", "pix-presets-seg pix-presets-run", { role: "group", "aria-label": "Run" });
  // One question per control (12-16): the Category list says FROM WHERE, this switch says what each Run does.
  // render() rewrites the titles with the list's name.
  const rOne = h("button", "", { text: "This one", title: "Every Run uses the preset shown" });
  const rRnd = h("button", "", { text: "Random", title: "Each Run picks a random preset from the list and keeps it on the node" });
  const rAll = h("button", "", { text: "All", title: "One Run makes a picture with every preset of the list, one after another" });
  run.append(rOne, rRnd, rAll);
  act.append(browse, fav, copy);
  side.append(seg, act, run, works, best);
  mid.append(pic, side);

  const upd = h("div", "pix-presets-upd");
  upd.hidden = true;
  const updT = h("span", "", { text: "This preset has a newer version." });
  const updUse = h("button", "pix-presets-btn", { text: "Use the new one", title: "Take the improved text of this preset" });
  upd.append(updT, updUse);

  const pv = h("div", "pix-presets-prev", { title: "The finished prompt" });
  root.append(band, r1, r2, r3, mid, fields, upd, pv);
  return { root, q, qi, cat, prev, preset, next, pic, mixAdd, mix, mixSel, mixDice, mixSwap, mixX, bT2i, bEdit, fields, works, best, browse, fav, copy, rOne, rRnd, rAll, upd, updT, updUse, pv };
}

// The label comes back as the same NODES (Copy keeps its "prompt" part, which a narrow node hides). A second click
// inside the 700 ms must not save "Copied" as the label (review 12-15: a double-click left "Copied" for good):
// the REAL label is kept once, and only the last timer puts it back.
export function flash(btn, label) {
  if (label && !btn._pixLabel) btn._pixLabel = [...btn.childNodes];
  clearTimeout(btn._pixFlashT);
  btn.classList.add("is-flashing");
  if (label) btn.textContent = label;
  btn._pixFlashT = setTimeout(() => {
    btn.classList.remove("is-flashing");
    if (btn._pixLabel) { btn.replaceChildren(...btn._pixLabel); btn._pixLabel = null; }
  }, 700);
}
