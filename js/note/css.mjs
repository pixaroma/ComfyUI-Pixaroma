import { BRAND } from "../shared/index.mjs";
import { pixAsset } from "../shared/api_url.mjs";

let _injected = false;

export function injectCSS() {
  if (_injected) return;
  _injected = true;
  const s = document.createElement("style");
  s.setAttribute("data-pixaroma-note", "1");
  s.textContent = `
/* ── On-canvas node body ───────────────────────────────────── */
.pix-note-body {
  position: relative;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  padding: 10px 12px;
  overflow-y: auto;
  overflow-x: hidden;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 13px;
  line-height: 1.5;
  color: #e4e4e4;
  word-wrap: break-word;
  user-select: text;
  text-decoration: none !important;
  text-shadow: none;
}
.pix-note-body::-webkit-scrollbar { width: 6px; }
.pix-note-body::-webkit-scrollbar-track { background: transparent; }
.pix-note-body::-webkit-scrollbar-thumb { background: #444; border-radius: 3px; }
.pix-note-body::-webkit-scrollbar-thumb:hover { background: ${BRAND}; }
.pix-note-body h1 { font-size: 20px; font-weight: 700; margin: 4px 0 8px; color: #fff; }
.pix-note-body h2 { font-size: 16px; font-weight: 700; margin: 10px 0 6px; color: #fff; }
.pix-note-body h3 { font-size: 14px; font-weight: 700; margin: 8px 0 4px; color: #fff; }
.pix-note-body p  { margin: 6px 0; }
.pix-note-body hr { border: none; border-top: 1px solid var(--pix-note-line, ${BRAND}); margin: 10px 0; }
.pix-note-body ul, .pix-note-body ol { margin: 4px 0 4px 20px; padding: 0; }
/* ComfyUI's base stylesheet (tailwind preflight, in @layer base) sets
   ol, ul { list-style: none }, which hid every number and bullet in a note.
   Put the browser's own markers back; an unlayered rule beats a layered one.
   The Info reading window shows notes with this same class. */
.pix-note-body ol { list-style-type: decimal; }
.pix-note-body ul { list-style-type: disc; }
.pix-note-body ul ul, .pix-note-body ol ul { list-style-type: circle; }
.pix-note-body ul ul ul, .pix-note-body ol ul ul, .pix-note-body ul ol ul, .pix-note-body ol ol ul { list-style-type: square; }
.pix-note-body li { margin: 2px 0; }
.pix-note-body code {
  background: #2a2a2a; padding: 0 5px; border-radius: 3px;
  font-family: "Consolas", "Courier New", monospace; font-size: 0.92em;
}
.pix-note-body pre {
  position: relative;
  background: #1a1a1a; border: 1px solid #333; border-radius: 4px;
  padding: 8px 10px; overflow-x: auto; margin: 8px 0;
  font-family: "Consolas", "Courier New", monospace; font-size: 12px;
}
.pix-note-body pre code { background: transparent; padding: 0; }
/* Copy-to-clipboard button revealed on pre hover */
.pix-note-copybtn {
  position: absolute; top: 4px; right: 4px;
  display: inline-flex; align-items: center; justify-content: center;
  width: 22px; height: 22px; padding: 0;
  background: rgba(0,0,0,0.55); border: 1px solid #333; border-radius: 3px;
  cursor: pointer; opacity: 0; transition: opacity 120ms, background 120ms;
}
.pix-note-body pre:hover .pix-note-copybtn { opacity: 0.9; }
.pix-note-copybtn:hover { background: ${BRAND}; border-color: ${BRAND}; opacity: 1; }
.pix-note-copybtn.copied { background: #5bd45b; border-color: #5bd45b; opacity: 1; }
.pix-note-copybtn img {
  width: 12px; height: 12px; pointer-events: none;
  filter: brightness(0) invert(1);
}
.pix-note-body a { color: ${BRAND}; text-decoration: underline; cursor: pointer; }
.pix-note-body a:hover { text-decoration: none; }
.pix-note-body label { display: inline-flex; align-items: center; gap: 6px; cursor: default; }

/* Placeholder shown when content empty */
.pix-note-placeholder {
  color: #666; font-style: italic; pointer-events: none;
  text-decoration: none !important;
}

/* Pixaroma block pills — flat style matching the Edit button. Rules
   target both the on-canvas body AND the editor interior so the user
   sees the real pill while editing (WYSIWYG), not a plain link. */
.pix-note-body a.pix-note-dl,
.pix-note-body a.pix-note-yt,
.pix-note-body a.pix-note-discord,
.pix-note-body a.pix-note-vp,
.pix-note-body a.pix-note-rm,
.pix-note-editarea a.pix-note-dl,
.pix-note-editarea a.pix-note-yt,
.pix-note-editarea a.pix-note-discord,
.pix-note-editarea a.pix-note-vp,
.pix-note-editarea a.pix-note-rm,
.pix-note-editarea a.pix-note-btn-plain,
.pix-note-body a.pix-note-btn-plain,
.pix-note-prevwrap a.pix-note-dl,
.pix-note-prevwrap a.pix-note-yt,
.pix-note-prevwrap a.pix-note-discord,
.pix-note-prevwrap a.pix-note-vp,
.pix-note-prevwrap a.pix-note-rm,
.pix-note-prevwrap a.pix-note-btn-plain {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  margin: 2px;
  color: #fff;
  border-radius: 4px;
  text-decoration: none !important;
  font-weight: 600;
  font-size: 11px;
  line-height: 1.2;
  /* Flat, no drop shadow — shadows made the buttons look floaty against
     the dark note body. Distinct background colours already provide
     enough separation. */
  box-shadow: none;
  cursor: pointer;
  vertical-align: middle;
}
/* Btn picker drives all three Pixaroma-styled pills (Download, View
   Page, Read More) via the --pix-note-btn CSS var. Icon is the
   semantic distinguisher; color is unified. YouTube and Discord pills
   keep their brand colors below (recognition is the whole point). */
.pix-note-body a.pix-note-dl,
.pix-note-editarea a.pix-note-dl,
.pix-note-prevwrap a.pix-note-dl,
.pix-note-body a.pix-note-vp,
.pix-note-editarea a.pix-note-vp,
.pix-note-prevwrap a.pix-note-vp,
.pix-note-body a.pix-note-rm,
.pix-note-editarea a.pix-note-rm,
.pix-note-prevwrap a.pix-note-rm,
.pix-note-body a.pix-note-btn-plain,
.pix-note-editarea a.pix-note-btn-plain,
.pix-note-prevwrap a.pix-note-btn-plain {
  /* Per-instance colour stamped inline by the JS overrides this default
     (inline always wins). The default is here for backwards compat so
     old buttons authored before per-instance colour still pick up the
     toolbar Btn picker via --pix-note-btn (when present). */
  background: var(--pix-note-btn, ${BRAND});
}
.pix-note-body a.pix-note-yt,
.pix-note-editarea a.pix-note-yt,
.pix-note-prevwrap a.pix-note-yt { background: #ff3838; }
.pix-note-body a.pix-note-discord,
.pix-note-editarea a.pix-note-discord,
.pix-note-prevwrap a.pix-note-discord { background: #5865f2; }
.pix-note-body a.pix-note-dl:hover,
.pix-note-body a.pix-note-yt:hover,
.pix-note-body a.pix-note-discord:hover,
.pix-note-body a.pix-note-vp:hover,
.pix-note-body a.pix-note-rm:hover,
.pix-note-body a.pix-note-btn-plain:hover,
.pix-note-editarea a.pix-note-dl:hover,
.pix-note-editarea a.pix-note-yt:hover,
.pix-note-editarea a.pix-note-discord:hover,
.pix-note-editarea a.pix-note-vp:hover,
.pix-note-editarea a.pix-note-rm:hover,
.pix-note-editarea a.pix-note-btn-plain:hover { filter: brightness(1.1); }

/* Block icons via SVG mask so they follow text colour (white on a
   coloured pill). One base rule for size + currentColor, then per-class
   rules for the mask image. */
.pix-note-body a.pix-note-dl::before,
.pix-note-body a.pix-note-yt::before,
.pix-note-body a.pix-note-discord::before,
.pix-note-body a.pix-note-vp::before,
.pix-note-body a.pix-note-rm::before,
.pix-note-editarea a.pix-note-dl::before,
.pix-note-editarea a.pix-note-yt::before,
.pix-note-editarea a.pix-note-discord::before,
.pix-note-editarea a.pix-note-vp::before,
.pix-note-editarea a.pix-note-rm::before,
.pix-note-prevwrap a.pix-note-dl::before,
.pix-note-prevwrap a.pix-note-yt::before,
.pix-note-prevwrap a.pix-note-discord::before,
.pix-note-prevwrap a.pix-note-vp::before,
.pix-note-prevwrap a.pix-note-rm::before {
  content: "";
  display: inline-block;
  width: 12px; height: 12px;
  background-color: currentColor;
  -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat;
  -webkit-mask-position: center; mask-position: center;
  -webkit-mask-size: contain;    mask-size: contain;
}
.pix-note-body a.pix-note-dl::before,
.pix-note-editarea a.pix-note-dl::before,
.pix-note-prevwrap a.pix-note-dl::before {
  -webkit-mask-image: url(${pixAsset("icons/ui/download-model.svg")});
          mask-image: url(${pixAsset("icons/ui/download-model.svg")});
}
.pix-note-body a.pix-note-yt::before,
.pix-note-editarea a.pix-note-yt::before,
.pix-note-prevwrap a.pix-note-yt::before {
  -webkit-mask-image: url(${pixAsset("icons/ui/youtube.svg")});
          mask-image: url(${pixAsset("icons/ui/youtube.svg")});
}
.pix-note-body a.pix-note-discord::before,
.pix-note-editarea a.pix-note-discord::before,
.pix-note-prevwrap a.pix-note-discord::before {
  -webkit-mask-image: url(${pixAsset("icons/ui/discord.svg")});
          mask-image: url(${pixAsset("icons/ui/discord.svg")});
}
.pix-note-body a.pix-note-vp::before,
.pix-note-editarea a.pix-note-vp::before,
.pix-note-prevwrap a.pix-note-vp::before {
  -webkit-mask-image: url(${pixAsset("icons/ui/view-model-page.svg")});
          mask-image: url(${pixAsset("icons/ui/view-model-page.svg")});
}
.pix-note-body a.pix-note-rm::before,
.pix-note-editarea a.pix-note-rm::before,
.pix-note-prevwrap a.pix-note-rm::before {
  -webkit-mask-image: url(${pixAsset("icons/ui/read-more.svg")});
          mask-image: url(${pixAsset("icons/ui/read-more.svg")});
}

/* ── Button Design block wrapper + decorations ──────────────
   .pix-note-btnblock pairs the pill with an optional folder-hint line
   so they stay together as one visual unit. .pix-note-btnsize shows a
   muted size value inside the pill (with a subtle dot separator from
   the label). .pix-note-folderhint renders on its own line below the
   pill, prefixed by a folder icon — same look as the old markdown
   "Place in: ComfyUI/..." note. */
.pix-note-body .pix-note-btnblock,
.pix-note-editarea .pix-note-btnblock,
.pix-note-prevwrap .pix-note-btnblock {
  display: inline-block;
  max-width: 100%;
  vertical-align: top;
}
.pix-note-body .pix-note-btnsize,
.pix-note-editarea .pix-note-btnsize,
.pix-note-prevwrap .pix-note-btnsize {
  font-weight: 500;
  opacity: 0.9;
  white-space: nowrap;
}
.pix-note-body .pix-note-btnsize::before,
.pix-note-editarea .pix-note-btnsize::before,
.pix-note-prevwrap .pix-note-btnsize::before {
  /* Middle-dot separator between the label and size hint. Inline ::before
     rather than a real element so selection/backspace collapses it with
     the size text rather than leaving a stray character behind. */
  content: "\\2022";
  margin: 0 6px 0 2px;
  opacity: 0.55;
  font-weight: 700;
}
.pix-note-body .pix-note-folderhint,
.pix-note-editarea .pix-note-folderhint,
.pix-note-prevwrap .pix-note-folderhint {
  display: block;
  /* Shrink the box to its content so the pencil-edit button (which
     positions itself at the element's right edge) lands right after
     the text instead of at the far right of the editor. fit-content
     keeps the block on its own line; max-width prevents very long
     folder paths from blowing past the editor. */
  width: fit-content;
  max-width: 100%;
  margin: 4px 2px 2px 2px;
  padding: 2px 0;
  color: var(--pix-note-line, #9a9a9a);
  font-size: 12px;
  font-style: italic;
  line-height: 1.4;
}
.pix-note-body .pix-note-folderhint::before,
.pix-note-editarea .pix-note-folderhint::before,
.pix-note-prevwrap .pix-note-folderhint::before {
  content: "";
  display: inline-block;
  width: 12px; height: 12px;
  background-color: currentColor;
  -webkit-mask: url(${pixAsset("icons/ui/folder.svg")}) no-repeat center / contain;
          mask: url(${pixAsset("icons/ui/folder.svg")}) no-repeat center / contain;
  vertical-align: -2px;
  margin-right: 6px;
  opacity: 0.85;
}

/* Inline icons: empty span rendered via mask-image + currentColor.
   Per-icon mask-image URLs come from the dynamically-injected
   <style id="pix-note-icon-css"> (see js/note/icons.mjs).
   Default: solid 1.2em×1.2em colored rectangle when no matching
   per-icon rule is present — deliberately visible to signal a
   missing / unknown icon rather than rendering invisibly.
   Kept as a plain inline-block with NO user-select, cursor, or
   contenteditable overrides — earlier attempts at each
   (user-select:all, contenteditable="false", cursor:pointer + JS
   click-to-select) all created regressions around caret placement
   or heading formatBlock. The trailing &nbsp; in renderIconHTML
   gives the caret a reliable landing character after the icon.
   To re-color: drag-select over the icon, then pick a color from
   the text-color picker. To delete: Backspace once from the right
   side of the icon. */
.pix-note-ic {
  display: inline-block;
  width: 18px;
  height: 18px;
  vertical-align: -4px;
  margin: 0 4px;
  /* No user-select / pointer-events overrides. user-select:none
     made Ctrl+A skip icons in the selection (so Delete left them
     behind). pointer-events:none broke arrow-key caret traversal
     (browser would skip the icon entirely instead of pausing at
     its edges). The _iconClickHandler in core.mjs explicitly places
     the caret based on click X relative to the icon's bbox, so we
     don't need either CSS guard for click placement. */
  background-color: currentColor;
  -webkit-mask-size: contain;
          mask-size: contain;
  -webkit-mask-repeat: no-repeat;
          mask-repeat: no-repeat;
  -webkit-mask-position: center;
          mask-position: center;
}

/* Inline-icon size attribute - fixed pixel dimensions so icons render
   the same regardless of heading level (em-scaling caused inconsistent
   sizes across H1/H2/H3 vs body text). data-size="m" intentionally has
   NO rule so the default 18px stays implicit and saved markup is
   minimal. The horizontal margin: 0 1px on the base rule gives a
   clickable gap between adjacent icons (caret can land between them). */
.pix-note-ic[data-size="s"]  { width: 14px; height: 14px; vertical-align: -3px; }
.pix-note-ic[data-size="l"]  { width: 28px; height: 28px; vertical-align: -7px; }
.pix-note-ic[data-size="xl"] { width: 40px; height: 40px; vertical-align: -10px; }

/* Hover-reveal Edit button */
.pix-note-editbtn {
  position: absolute;
  top: 6px; right: 10px;
  display: inline-flex; align-items: center; gap: 4px;
  padding: 4px 10px;
  background: ${BRAND};
  color: #fff;
  border: none;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  opacity: 0;
  transition: opacity 120ms ease;
  z-index: 10;
  /* Flat — no drop shadow, matches the pill buttons inside the note. */
  box-shadow: none;
}
.pix-note-editbtn-icon {
  width: 12px; height: 12px; pointer-events: none;
  /* SVG is rendered black by default; tint to white to match button text. */
  filter: brightness(0) invert(1);
}
.pix-note-wrap:hover .pix-note-editbtn { opacity: 0.95; }
.pix-note-editbtn:hover { opacity: 1 !important; filter: brightness(1.1); }

.pix-note-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
}

/* Toast for clipboard feedback */
.pix-note-toast {
  position: fixed;
  bottom: 30px;
  left: 50%;
  transform: translateX(-50%);
  background: #222;
  border: 1px solid ${BRAND};
  color: #fff;
  padding: 8px 14px;
  border-radius: 5px;
  font-size: 13px;
  z-index: 100000;
  box-shadow: 0 4px 14px rgba(0,0,0,.5);
  pointer-events: none;
  opacity: 0;
  transition: opacity 180ms ease;
}
.pix-note-toast.show { opacity: 1; }

/* ── Editor overlay ───────────────────────────────────────── */
.pix-note-overlay {
  position: fixed; inset: 0; background: rgba(0,0,0,0.72);
  z-index: 99990; display: flex; align-items: center; justify-content: center;
  font-family: "Segoe UI", system-ui, sans-serif;
}
.pix-note-panel {
  background: #1b1b1b; border: 1px solid #333; border-radius: 8px;
  width: min(920px, 94vw); height: min(720px, 90vh);
  display: flex; flex-direction: column; overflow: hidden;
  box-shadow: 0 12px 40px rgba(0,0,0,.6);
  position: relative;
}
.pix-note-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 14px; background: #252525; border-bottom: 1px solid #333;
  color: #eee;
}
.pix-note-title { display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 600; }
.pix-note-title-logo { width: 18px; height: 18px; }
.pix-note-title-brand { color: ${BRAND}; }
.pix-note-close {
  background: none; border: none; color: #aaa; font-size: 22px; cursor: pointer;
  width: 28px; height: 28px; line-height: 1; border-radius: 4px;
}
.pix-note-close:hover { background: #333; color: #fff; }

.pix-note-main {
  flex: 1; display: flex; flex-direction: column; overflow: hidden;
  position: relative;
}
.pix-note-editarea {
  flex: 1; overflow-y: auto; padding: 14px 18px; color: #e4e4e4; font-size: 13px;
  line-height: 1.55; background: #111111; outline: none;
}
.pix-note-editarea:focus-visible { outline: 1px solid ${BRAND}; outline-offset: -2px; }
/* Consistent vertical spacing between blocks. The browser's default p margin
   (1em ≈ 16px) was way larger than its default div margin (0), which made
   old content and new Enter-pressed content look mismatched. */
.pix-note-editarea p, .pix-note-editarea div { margin: 0 0 6px 0; }
.pix-note-editarea p:last-child, .pix-note-editarea div:last-child { margin-bottom: 0; }
.pix-note-editarea h1 { font-size: 22px; font-weight: 700; margin: 4px 0 8px; color: #fff; }
.pix-note-editarea h2 { font-size: 17px; font-weight: 700; margin: 10px 0 6px; color: #fff; }
.pix-note-editarea h3 { font-size: 15px; font-weight: 700; margin: 8px 0 4px; color: #fff; }
.pix-note-editarea hr { border:none; border-top: 1px solid var(--pix-note-line, ${BRAND}); margin: 10px 0; }

/* Code / Preview view toggle (right-aligned in toolbar) */
.pix-note-viewtoggle {
  margin-left: auto; display: inline-flex; background: #111;
  padding: 2px; border-radius: 4px; gap: 2px;
}
.pix-note-viewtoggle button {
  background: transparent; border: none; color: #888;
  padding: 3px 10px; font-size: 11px; font-weight: 600;
  border-radius: 3px; cursor: pointer;
}
.pix-note-viewtoggle button.active { background: ${BRAND}; color: #fff; }

/* ── Code view: <pre> overlay under transparent <textarea> ─────────── */
.pix-note-codewrap {
  position: relative;
  flex: 1;
  margin: 8px 12px 0;
  background: #111111;
  border: 1px solid #2a2a2a;
  border-radius: 6px;
  overflow: hidden;
  min-height: 120px;
}
.pix-note-hl,
.pix-note-raw {
  position: absolute;
  inset: 0;
  margin: 0;
  padding: 10px 12px;
  border: 0;
  font-family: "Consolas", "Menlo", "Monaco", monospace;
  font-size: 13px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
  tab-size: 2;
}
.pix-note-hl {
  pointer-events: none;
  color: #e4e4e4;
  background: transparent;
  overflow: hidden;
  z-index: 1;
}
.pix-note-raw {
  resize: none;
  color: transparent;
  background: transparent;
  caret-color: ${BRAND};
  outline: none;
  overflow: auto;
  z-index: 2;
}
.pix-note-raw::selection { background: rgba(246, 103, 68, 0.35); color: transparent; }

/* Code-view syntax highlighting — see codeview.mjs tokenizeHTML for
   the full list of token types. Orange (brand) for the two things the
   user actually edits: attribute VALUES (URLs, labels) and pix-note-*
   classes. Everything else fades into the background. */
.pix-note-hl .tk-tag-punct   { color: #555; }
.pix-note-hl .tk-tag-name    { color: #555; }
.pix-note-hl .tk-attr-name   { color: #7a9cc6; }
.pix-note-hl .tk-attr-equals { color: #555; }
.pix-note-hl .tk-attr-value  { color: ${BRAND}; }
.pix-note-hl .tk-pix-class   { color: ${BRAND}; font-weight: 700; }
.pix-note-hl .tk-text        { color: #e4e4e4; }
.pix-note-hl .tk-entity      { color: #666; font-style: italic; }
.pix-note-hl .tk-whitespace  { /* no color — inherits */ }

/* Kept for back-compat in case any other code still targets the old
   class. Unused visually once task 2 lands. */
.pix-note-codearea { display: none; }

/* Help modal — mirrors the framework's pxf-help-overlay look
   (composer, paint, etc.) so the Note editor's Help dialog has the
   same visual language: centered modal, two-column content grid,
   orange section headers, footer with credit. Appended to the
   editor overlay (viewport-sized, position:fixed) rather than the
   inner panel; uses position:fixed itself so it's centered on the
   viewport regardless of panel height. Without this, a tall help
   (12+ sections) inside a shorter panel got its top clipped and
   the user couldn't see the header / close button. */
.pix-note-help-overlay {
  position: fixed; top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  background: #171718; border: 1px solid ${BRAND};
  border-radius: 10px; padding: 0;
  width: 960px; max-width: 95vw; max-height: 86vh;
  /* Above editor panel (.pix-note-overlay is 99990) but below the
     transient popups at 100000 (color / icon). */
  z-index: 99995; overflow: hidden;
  display: flex; flex-direction: column;
  box-shadow: 0 12px 40px rgba(0,0,0,0.6);
}
.pix-note-help-header {
  display: flex; align-items: center; padding: 14px 20px;
  border-bottom: 1px solid #2a2a2a;
}
.pix-note-help-header h3 {
  flex: 1; color: ${BRAND}; font-size: 14px; margin: 0; font-weight: 600;
}
.pix-note-help-close {
  background: #2a2a2a; color: #ccc; border: 1px solid #3a3a3a;
  border-radius: 4px; padding: 4px 10px; cursor: pointer;
  font-size: 13px; line-height: 1; flex-shrink: 0;
}
.pix-note-help-close:hover { background: #3a3a3a; color: #fff; }
.pix-note-help-content {
  padding: 18px 24px; overflow-y: auto;
  max-height: calc(86vh - 110px);
  font-size: 11px; line-height: 1.7; color: #ccc;
  column-count: 2; column-gap: 36px;
}
.pix-note-help-section {
  break-inside: avoid; margin-bottom: 14px;
}
.pix-note-help-section:last-child { margin-bottom: 0; }
.pix-note-help-section h4 {
  color: ${BRAND};
  margin: 0 0 6px 0; font-size: 11px; font-weight: 700;
  letter-spacing: 0.6px; text-transform: uppercase;
}
.pix-note-help-grid {
  display: grid; grid-template-columns: max-content 1fr;
  gap: 3px 14px;
}
.pix-note-help-grid b { color: #eee; white-space: nowrap; font-weight: 600; }
.pix-note-help-grid span { color: #bbb; }
/* Inline the actual toolbar icons inside the help label column so
   users can recognise "that's the button I click". Reuses the exact
   classes the toolbar uses (.pix-note-tbtn-maskicon, -multi, -icon)
   and just pins them to 14x14 with a small baseline nudge so they
   sit right next to the label text. The two-layer color-picker
   icons default their "drop" tint to Pixaroma orange inside the
   help — the tint CSS var falls through to currentColor on
   toolbar buttons, but in the help we want all five pickers to
   read as "color picker" with a recognisable tinted droplet. */
.pix-note-help-grid .pix-note-tbtn-maskicon,
.pix-note-help-grid .pix-note-tbtn-maskicon-multi {
  width: 14px; height: 14px; vertical-align: -3px;
  display: inline-block;
  margin-right: 2px;
}
.pix-note-help-grid .pix-note-tbtn-maskicon-multi {
  --pix-note-tbtn-tint: ${BRAND};
}
.pix-note-help-grid img.pix-note-tbtn-icon {
  width: 14px; height: 14px; vertical-align: -3px;
  margin-right: 2px;
}
.pix-note-help-content b { color: #eee; }
.pix-note-help-content code {
  background: #2a2c2e; border: 1px solid #444; border-radius: 3px;
  padding: 1px 5px; font-size: 10px; color: #ddd;
  font-family: "Consolas", monospace;
}
.pix-note-help-footer {
  padding: 10px 20px; border-top: 1px solid #2a2a2a;
  font-size: 10px; color: #666; text-align: center; line-height: 1.6;
  flex-shrink: 0;
}
.pix-note-help-footer a { color: ${BRAND}; text-decoration: none; }
.pix-note-help-footer a:hover { text-decoration: underline; }
.pix-note-editarea a  { color: ${BRAND}; text-decoration: underline; }
.pix-note-editarea code { background: #2a2a2a; padding: 0 5px; border-radius: 3px; font-family: "Consolas", monospace; font-size: 0.92em; }
.pix-note-editarea pre  { background: #1a1a1a; border:1px solid #333; border-radius: 4px; padding: 8px 10px; font-family: "Consolas", monospace; font-size: 12px; }
/* Reset inline-code styling when nested inside <pre> — otherwise the
   editor shows the dark <pre> panel AND the inline <code> gray-per-word
   highlight, and <code>'s left padding only applies to the first line of
   multiline content (pushing "text1" right but leaving text2/3 flush). */
.pix-note-editarea pre code { background: transparent; padding: 0; font-size: inherit; }
/* Lists: reset both margin AND padding on ul/ol so the spacing is
   identical between bulleted and numbered. Without padding:0 the
   browser's default padding-inline-start differs between <ul> and
   <ol> just enough that toggling one into the other makes the
   whole list visibly jump up/down. Matches the .pix-note-body rule
   on line 38 so canvas-rendered notes look identical. Explicit
   li { margin: 2px 0 } pins per-item vertical spacing too. */
.pix-note-editarea ul, .pix-note-editarea ol { margin: 4px 0 4px 20px; padding: 0; }
/* Same markers as .pix-note-body above (the base stylesheet hides them). */
.pix-note-editarea ol { list-style-type: decimal; }
.pix-note-editarea ul { list-style-type: disc; }
.pix-note-editarea ul ul, .pix-note-editarea ol ul { list-style-type: circle; }
.pix-note-editarea ul ul ul, .pix-note-editarea ol ul ul, .pix-note-editarea ul ol ul, .pix-note-editarea ol ol ul { list-style-type: square; }
.pix-note-editarea li { margin: 2px 0; }

.pix-note-footer {
  display: flex; justify-content: flex-end; gap: 8px;
  padding: 10px 14px; background: #202020; border-top: 1px solid #333;
}
.pix-note-btn {
  padding: 6px 14px; border-radius: 4px; font-size: 12px; font-weight: 600;
  border: 1px solid #333; background: #2a2a2a; color: #ddd; cursor: pointer;
}
.pix-note-btn:hover { background: #333; }
.pix-note-btn.primary { background: ${BRAND}; border-color: ${BRAND}; color: #fff; }
.pix-note-btn.primary:hover { filter: brightness(1.08); }
.pix-note-btn.ghost { background: transparent; }

/* ── Unsaved-changes confirm modal ───────────────────────── */
.pix-note-confirm-backdrop {
  position: absolute; inset: 0;
  background: rgba(0,0,0,.55);
  display: flex; align-items: center; justify-content: center;
  z-index: 100010;
}
.pix-note-confirm-box {
  min-width: 360px; max-width: 460px;
  background: #1e1e1e;
  border: 1px solid #3a3a3a;
  border-radius: 6px;
  padding: 18px 22px 16px;
  box-shadow: 0 12px 40px rgba(0,0,0,.6);
}
.pix-note-confirm-title {
  font-size: 14px; font-weight: 700; color: #fff; margin-bottom: 6px;
}
.pix-note-confirm-text {
  font-size: 12px; color: #bbb; margin-bottom: 14px; line-height: 1.45;
  text-wrap: pretty;
}
.pix-note-confirm-actions {
  display: flex; justify-content: flex-end; gap: 8px;
}

/* ── Toolbar ──────────────────────────────────────────────── */
.pix-note-toolbar {
  display: flex; flex-wrap: wrap; align-items: center; gap: 3px;
  padding: 6px 8px; background: #202020; border-bottom: 1px solid #333;
}
.pix-note-tbtn {
  display: inline-flex; align-items: center; justify-content: center;
  min-width: 26px; height: 26px; padding: 0 7px;
  background: #2a2a2a; border: 1px solid transparent; border-radius: 3px;
  color: #ddd; font-size: 12px; font-weight: 600; cursor: pointer;
  user-select: none;
}
.pix-note-tbtn:hover:not(:disabled) { background: #333; border-color: #444; }
.pix-note-tbtn.active { background: ${BRAND}; color: #fff; border-color: ${BRAND}; }
/* Disabled toolbar button — grey it out and block clicks. Currently
   driven by the heading active-state hook when the cursor is inside
   a table cell (heading replace would clobber the whole table). */
.pix-note-tbtn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
  background: #2a2a2a;
  border-color: transparent;
  color: #777;
}
.pix-note-tbtn.pix-note-tbtn-accent {
  background: ${BRAND}; color: #fff; border-color: ${BRAND};
}
.pix-note-tbtn.pix-note-tbtn-accent:hover { filter: brightness(1.1); background: ${BRAND}; }
.pix-note-tbtn-icon {
  width: 14px; height: 14px; pointer-events: none;
  filter: brightness(0) invert(1);
}
/* ── Tintable SVG mask icons for toolbar buttons ─────────────────────
   Used by the 5 color pickers (text, highlight, bg, button, line) and
   the 3 plain action buttons (link, code, separator). Mask stamps the
   SVG; background-color fills it. Picker buttons set --pix-note-tbtn-
   tint inline to the user's chosen color — the icon then reads that
   var. Plain buttons leave the var unset, so background-color falls
   back to currentColor (toolbar text color). */
.pix-note-tbtn-maskicon {
  display: inline-block;
  width: 14px;
  height: 14px;
  vertical-align: -2px;
  background-color: var(--pix-note-tbtn-tint, currentColor);
  -webkit-mask-repeat: no-repeat;
          mask-repeat: no-repeat;
  -webkit-mask-position: center;
          mask-position: center;
  -webkit-mask-size: contain;
          mask-size: contain;
  pointer-events: none;
}
/* Two-layer mask icons for the 5 color pickers. Outline stays
   currentColor (toolbar-white); drop takes --pix-note-tbtn-tint (the
   user's picked color). User authored each as two separate SVGs —
   <name>-outline.svg + <name>-drop.svg — layered via ::before / ::after.
   The wrapper has NO background-color itself, unlike the single-layer
   .pix-note-tbtn-maskicon class; the two pseudo-elements paint their
   own backgrounds. */
.pix-note-tbtn-maskicon-multi {
  position: relative;
  display: inline-block;
  width: 14px;
  height: 14px;
  vertical-align: -2px;
  pointer-events: none;
}
.pix-note-tbtn-maskicon-multi::before,
.pix-note-tbtn-maskicon-multi::after {
  content: "";
  position: absolute;
  inset: 0;
  -webkit-mask-repeat: no-repeat;
          mask-repeat: no-repeat;
  -webkit-mask-position: center;
          mask-position: center;
  -webkit-mask-size: contain;
          mask-size: contain;
}
.pix-note-tbtn-maskicon-multi::before { background-color: currentColor; }
.pix-note-tbtn-maskicon-multi::after  { background-color: var(--pix-note-tbtn-tint, currentColor); }

.pix-note-icon-text-color::before {
  -webkit-mask-image: url(${pixAsset("icons/ui/text-color-outline.svg")});
          mask-image: url(${pixAsset("icons/ui/text-color-outline.svg")});
}
.pix-note-icon-text-color::after {
  -webkit-mask-image: url(${pixAsset("icons/ui/text-color-drop.svg")});
          mask-image: url(${pixAsset("icons/ui/text-color-drop.svg")});
}
.pix-note-icon-highlight-color::before {
  -webkit-mask-image: url(${pixAsset("icons/ui/highlight-color-outline.svg")});
          mask-image: url(${pixAsset("icons/ui/highlight-color-outline.svg")});
}
.pix-note-icon-highlight-color::after {
  -webkit-mask-image: url(${pixAsset("icons/ui/highlight-color-drop.svg")});
          mask-image: url(${pixAsset("icons/ui/highlight-color-drop.svg")});
}
.pix-note-icon-bg-color::before {
  -webkit-mask-image: url(${pixAsset("icons/ui/bg-color-outline.svg")});
          mask-image: url(${pixAsset("icons/ui/bg-color-outline.svg")});
}
.pix-note-icon-bg-color::after {
  -webkit-mask-image: url(${pixAsset("icons/ui/bg-color-drop.svg")});
          mask-image: url(${pixAsset("icons/ui/bg-color-drop.svg")});
}
.pix-note-icon-button-color::before {
  -webkit-mask-image: url(${pixAsset("icons/ui/button-color-outline.svg")});
          mask-image: url(${pixAsset("icons/ui/button-color-outline.svg")});
}
.pix-note-icon-button-color::after {
  -webkit-mask-image: url(${pixAsset("icons/ui/button-color-drop.svg")});
          mask-image: url(${pixAsset("icons/ui/button-color-drop.svg")});
}
.pix-note-icon-line-color::before {
  -webkit-mask-image: url(${pixAsset("icons/ui/line-color-outline.svg")});
          mask-image: url(${pixAsset("icons/ui/line-color-outline.svg")});
}
.pix-note-icon-line-color::after {
  -webkit-mask-image: url(${pixAsset("icons/ui/line-color-drop.svg")});
          mask-image: url(${pixAsset("icons/ui/line-color-drop.svg")});
}
.pix-note-icon-separator {
  -webkit-mask-image: url(${pixAsset("icons/ui/separator.svg")});
          mask-image: url(${pixAsset("icons/ui/separator.svg")});
}
.pix-note-icon-code {
  -webkit-mask-image: url(${pixAsset("icons/ui/code.svg")});
          mask-image: url(${pixAsset("icons/ui/code.svg")});
}
.pix-note-icon-list-dot {
  -webkit-mask-image: url(${pixAsset("icons/ui/list-dot.svg")});
          mask-image: url(${pixAsset("icons/ui/list-dot.svg")});
}
.pix-note-icon-list-number {
  -webkit-mask-image: url(${pixAsset("icons/ui/list-number.svg")});
          mask-image: url(${pixAsset("icons/ui/list-number.svg")});
}
.pix-note-icon-link {
  -webkit-mask-image: url(${pixAsset("icons/ui/link.svg")});
          mask-image: url(${pixAsset("icons/ui/link.svg")});
}
.pix-note-tbtn.italic { font-style: italic; font-family: Georgia, serif; }
.pix-note-tbtn.under { text-decoration: underline; }
.pix-note-tbtn.strike { text-decoration: line-through; }
.pix-note-tsep { width: 1px; height: 18px; background: #3a3a3a; margin: 0 4px; }
.pix-note-tgroup { display: inline-flex; gap: 3px; }
.pix-note-tspacer { flex: 1 1 auto; min-width: 8px; }

/* Color popover styles previously lived here; the 5 toolbar pickers
   (text / highlight / Bg / Btn / Ln) now use the shared Pixaroma Color
   Picker module (js/shared/color_picker.mjs) which injects its own
   .pix-cp-* styles on first use. */

/* Generic picker-modal shell — used by the icon picker and the
   separator picker (and intended for future picker buttons that need
   a centred modal). Two parallel class names (.pix-note-iconpop-* and
   .pix-note-modal-*) resolve to the same styles via grouped selectors.
   The icon picker uses the legacy iconpop-* names; new pickers use the
   generic modal-* names. The editor's hasModal selectors include both
   .pix-note-iconpop AND .pix-note-modal-backdrop so Esc / overlay-
   mousedown don't tear the editor down while either is open
   (Pattern #27). */
.pix-note-iconpop-backdrop,
.pix-note-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  z-index: 100000;
  display: flex;
  align-items: center;
  justify-content: center;
}
.pix-note-iconpop,
.pix-note-modal {
  background: #1a1a1a;
  /* Popup inherits this color down to .pix-note-iconswatch .pix-note-ic
     — tile previews show what the icon will look like when inserted
     (which is currentColor = surrounding text color ≈ editor default).
     Matches the editor's default text color on .pix-note-editarea. */
  color: #e4e4e4;
  border: 1px solid #444;
  border-radius: 6px;
  padding: 14px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.6);
  /* Fixed inner width so the colour picker, size pills, icon grid and
     footer all align edge-to-edge — no awkward gap on the right of
     the icon grid. 348px gives 7 ~42px tiles with 6px gaps. */
  width: 348px;
  max-width: 90vw;
  /* Modal-level scroll: if content exceeds viewport (e.g. tons of
     icons on a small screen) the whole modal scrolls, not the icon
     grid alone. Keeps the grid free of an inner scrollbar at typical
     viewport sizes. */
  max-height: 90vh;
  overflow-y: auto;
  box-sizing: content-box;
  display: flex;
  flex-direction: column;
}
.pix-note-iconswatches {
  display: grid;
  /* Stretch tiles edge-to-edge with the colour picker / size pills /
     footer above and below. Aspect-ratio on the tile keeps them
     square at whatever column width the grid resolves to. */
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
}
.pix-note-iconswatch {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  aspect-ratio: 1;
  min-width: 32px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid transparent;
  border-radius: 4px;
  cursor: pointer;
  padding: 0;
}
.pix-note-iconswatch:hover {
  border-color: #f66744;
  background: rgba(246, 103, 68, 0.15);
}
/* Selected tile — outline-only so the icon's actual colour stays
   readable underneath. Strong orange border + inset ring for double-
   stroke contrast against the dark base. Override hover-on-selected
   so an orange tint doesn't paint over the icon while the cursor is
   on the selected tile. */
.pix-note-iconswatch.selected,
.pix-note-iconswatch.selected:hover {
  background: rgba(255, 255, 255, 0.04);
  border-color: ${BRAND};
  box-shadow: 0 0 0 1px ${BRAND} inset;
}
.pix-note-iconswatch .pix-note-ic {
  /* Inside the picker, render at a fixed 18px regardless of the
     document's font-size so tiles stay visually uniform. */
  width: 18px;
  height: 18px;
  vertical-align: middle;
}
.pix-note-iconpop-empty {
  color: #888;
  font-size: 12px;
  padding: 12px 6px;
  max-width: 220px;
  text-align: center;
  line-height: 1.4;
}
/* One-line helper at the top of the picker — walks the user through
   the workflow order. Sits above the colour picker. */
.pix-note-iconpop-hint,
.pix-note-modal-hint {
  color: #aaa;
  font-size: 11.5px;
  font-family: "Segoe UI", system-ui, sans-serif;
  line-height: 1.4;
  margin-bottom: 10px;
  text-align: center;
}

/* Icon-popup color section. Picker UI is rendered by the shared
   Pixaroma Color Picker module (.pix-cp-* classes in
   js/shared/color_picker.mjs). The wrapper just adds bottom margin
   so the picker doesn't crowd the size pills below it. */
.pix-cp + .pix-note-iconpop-size-row { margin-top: 8px; }

/* Icon-popup size pills - 4 small buttons in a row, the active one
   filled with BRAND orange. Mirrors the segmented control pattern
   used elsewhere in the editor. */
.pix-note-iconpop-size-row {
  display: flex;
  gap: 4px;
  margin-bottom: 8px;
}
.pix-note-iconpop-size-pill {
  flex: 1;
  padding: 4px 0;
  background: transparent;
  border: 1px solid #444;
  color: #999;
  border-radius: 3px;
  cursor: pointer;
  font-size: 11px;
  font-family: "Segoe UI", system-ui, sans-serif;
  text-align: center;
  transition: background 120ms, color 120ms, border-color 120ms;
}
.pix-note-iconpop-size-pill:hover {
  background: rgba(255, 255, 255, 0.04);
  color: #ccc;
}
.pix-note-iconpop-size-pill.selected {
  background: rgba(246, 103, 68, 0.18);
  border-color: ${BRAND};
  color: ${BRAND};
}

.pix-note-iconpop-empty code {
  background: rgba(255, 255, 255, 0.08);
  padding: 1px 4px;
  border-radius: 3px;
  font-family: monospace;
  color: #ddd;
}

/* Footer for picker modals — Insert (primary) + Cancel. Mirrors
   .pix-cp-modal-actions but kept local to avoid coupling to the
   shared color picker module. Insert is disabled until the user
   makes a selection. Two parallel class names so legacy iconpop
   markup and generic modal markup share the same look. */
.pix-note-iconpop-footer,
.pix-note-modal-footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 12px;
}
.pix-note-iconpop-btn,
.pix-note-modal-btn {
  height: 28px;
  padding: 0 14px;
  background: transparent;
  border: 1px solid #444;
  color: #ddd;
  border-radius: 3px;
  cursor: pointer;
  font-size: 12px;
  font-family: "Segoe UI", system-ui, sans-serif;
}
.pix-note-iconpop-btn:hover:not(:disabled),
.pix-note-modal-btn:hover:not(:disabled) {
  color: ${BRAND};
  border-color: ${BRAND};
}
.pix-note-iconpop-btn.primary,
.pix-note-modal-btn.primary {
  background: ${BRAND};
  border-color: ${BRAND};
  color: #fff;
}
.pix-note-iconpop-btn.primary:hover:not(:disabled),
.pix-note-modal-btn.primary:hover:not(:disabled) {
  background: #d54f2c;
  border-color: #d54f2c;
  color: #fff;
}
.pix-note-iconpop-btn:disabled,
.pix-note-modal-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* "Reset to defaults" footer button — sits on the LEFT of the footer
   (Cancel + Insert stay clustered on the right). margin-right: auto
   pushes it across the flex line into its own column. */
.pix-note-modal-btn-reset {
  margin-right: auto;
}

/* ── Generic modal text inputs ────────────────────────────────────
   Reusable single-line text input row (label above, input below).
   Used by the button picker for Label / URL / Size, and the folder
   hint picker for the folder path. */
.pix-note-modal-field {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-top: 8px;
}
.pix-note-modal-field .lbl {
  font-size: 11px;
  font-weight: 600;
  color: #bbb;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.pix-note-modal-field input {
  background: #0f0f0f;
  border: 1px solid #333;
  border-radius: 3px;
  color: #ddd;
  font-size: 12px;
  padding: 5px 8px;
  font-family: "Segoe UI", system-ui, sans-serif;
}
.pix-note-modal-field input:focus {
  outline: 1px solid ${BRAND};
  outline-offset: -1px;
  border-color: ${BRAND};
}
.pix-note-modal-field.disabled input {
  opacity: 0.45;
  pointer-events: none;
}

/* ── Button-type chooser (segmented control) ──────────────────────
   Four tiles in a row: Download / View Page / Read More / No icon.
   Mirrors .pix-note-iconpick visually but uses a smaller layout
   suited to the modal. */
.pix-note-modal-btnpick {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
  padding: 4px;
  background: #0f0f0f;
  border: 1px solid #2a2a2a;
  border-radius: 4px;
  margin-top: 4px;
}
.pix-note-modal-btnpick button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  padding: 8px 4px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 3px;
  color: #bbb;
  cursor: pointer;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 10.5px;
}
.pix-note-modal-btnpick button:hover {
  border-color: ${BRAND};
  background: rgba(246, 103, 68, 0.10);
}
.pix-note-modal-btnpick button.active {
  border-color: ${BRAND};
  background: rgba(255, 255, 255, 0.04);
  box-shadow: 0 0 0 1px ${BRAND} inset;
  color: ${BRAND};
}
.pix-note-modal-btnpick button .ico {
  display: inline-block;
  width: 16px; height: 16px;
  background-color: currentColor;
  -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat;
  -webkit-mask-position: center;  mask-position: center;
  -webkit-mask-size: contain;     mask-size: contain;
}
.pix-note-modal-btnpick button .ico-none {
  display: inline-block;
  width: 16px; height: 16px;
  border: 1px dashed currentColor;
  border-radius: 2px;
}

/* ── Separator picker modal ─────────────────────────────────────
   Variant chooser: 5 vertical tiles, each rendering an actual <hr>
   sample with the picked colour. Click selects, double-click commits
   (matches icon-picker UX). Default selection = solid (current
   visual). Each instance carries its own inline color so they don't
   share state with the toolbar's Ln colour picker. */
.pix-note-sep-variants {
  display: flex;
  flex-direction: column;
  gap: 8px;
  /* Breathing room after the colour picker / hex row above. */
  margin-top: 12px;
}
.pix-note-sep-variant {
  display: flex;
  align-items: center;
  height: 36px;
  padding: 0 14px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid transparent;
  border-radius: 4px;
  cursor: pointer;
  text-align: left;
}
.pix-note-sep-variant:hover {
  border-color: ${BRAND};
  background: rgba(246, 103, 68, 0.15);
}
/* Outline-only selected state — see the matching .pix-note-iconswatch
   rule for why we drop the orange tint and override hover. */
.pix-note-sep-variant.selected,
.pix-note-sep-variant.selected:hover {
  background: rgba(255, 255, 255, 0.04);
  border-color: ${BRAND};
  box-shadow: 0 0 0 1px ${BRAND} inset;
}
.pix-note-sep-variant hr {
  width: 100%;
  margin: 0;
}
/* Variant rules — these render BOTH inside the variant chooser tiles
   (where the tile sets its color via inline style) AND inside the
   editor body / on-canvas note (where the inserted <hr> carries
   inline color). currentColor wires the picked colour into border-top
   so each separator instance is independent of the toolbar Ln picker. */
hr.pix-note-hr-solid {
  border: none;
  border-top: 1px solid currentColor;
  margin: 12px 0;
}
hr.pix-note-hr-dashed {
  border: none;
  border-top: 1px dashed currentColor;
  margin: 12px 0;
}
hr.pix-note-hr-dotted {
  border: none;
  border-top: 2px dotted currentColor;
  margin: 12px 0;
}
hr.pix-note-hr-double {
  border: none;
  border-top: 3px double currentColor;
  margin: 12px 0;
}
hr.pix-note-hr-thick {
  border: none;
  border-top: 3px solid currentColor;
  margin: 12px 0;
}

/* ── Generic modal form rows ──────────────────────────────────────
   Reusable label + control rows for the new picker modals
   (separator chooser doesn't use them; grid picker does). Each row
   is a flex line: left label, right control. */
.pix-note-modal-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8px;
  font-family: "Segoe UI", system-ui, sans-serif;
}
.pix-note-modal-row .lbl {
  font-size: 11px;
  font-weight: 600;
  color: #bbb;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.pix-note-modal-row.disabled .lbl {
  color: #555;
}

/* Colour swatch button — opens the compact Pixaroma colour picker on
   click. Sized to read as a touchable target without dominating the
   row. The current colour is applied inline by the JS that owns it. */
.pix-note-modal-swatch {
  width: 36px;
  height: 22px;
  background: #f66744;
  border: 1px solid #444;
  border-radius: 3px;
  cursor: pointer;
  padding: 0;
  flex-shrink: 0;
}
.pix-note-modal-swatch:hover:not(:disabled) {
  border-color: ${BRAND};
}
.pix-note-modal-swatch:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* Toolbar button mask-icon for the "Insert icon" entry.
   Single-layer (no outline+drop split) — uses the existing
   .pix-note-tbtn-maskicon class for currentColor tinting. */
.pix-note-icon-icon-insert {
  -webkit-mask-image: url(${pixAsset("icons/ui/icon-insert.svg")});
          mask-image: url(${pixAsset("icons/ui/icon-insert.svg")});
}

/* ── Insert-link dialog inputs ───────────────────────────── */
.pix-note-linklbl {
  font-size: 10.5px; color: #888; text-transform: uppercase;
  letter-spacing: 0.5px; margin: 6px 0 3px;
}
.pix-note-linkinput {
  width: 100%; box-sizing: border-box;
  background: #0f0f0f; border: 1px solid #333; border-radius: 3px;
  color: #ddd; font-size: 12px; padding: 6px 8px;
  font-family: "Consolas", monospace;
}
.pix-note-linkinput:focus { outline: 1px solid ${BRAND}; outline-offset: -1px; border-color: ${BRAND}; }
.pix-note-linkerr {
  color: #e25b5b; font-size: 11px; margin-top: 6px; min-height: 14px;
}
.pix-note-confirm-box.wide { min-width: 560px; max-width: 720px; }
.pix-note-codeinput {
  width: 100%; box-sizing: border-box;
  background: #0f0f0f; border: 1px solid #333; border-radius: 3px;
  color: #ddd; font-size: 12px; padding: 6px 8px;
  font-family: "Consolas", "Courier New", monospace;
  resize: vertical; min-height: 120px;
  white-space: pre; tab-size: 2;
}
.pix-note-codeinput:focus { outline: 1px solid ${BRAND}; outline-offset: -1px; border-color: ${BRAND}; }

/* ── Block edit dialog ───────────────────────────────────── */
.pix-note-blockdlg {
  position: fixed; background: #1b1b1b; border: 1px solid #444;
  border-radius: 6px; padding: 14px 16px; z-index: 100001;
  box-shadow: 0 10px 30px rgba(0,0,0,.6);
  min-width: 420px; max-width: 90vw;
  font-family: "Segoe UI", system-ui, sans-serif;
}
.pix-note-blockdlg h4 { margin: 0 0 10px; color: #fff; font-size: 14px; }
.pix-note-blockdlg .field { display: flex; flex-direction: column; gap: 3px; margin-bottom: 8px; }
.pix-note-blockdlg label.lbl { font-size: 10.5px; color: #888; text-transform: uppercase; letter-spacing: 0.5px; }
.pix-note-blockdlg input {
  background: #0f0f0f; border: 1px solid #333; border-radius: 3px;
  color: #ddd; font-size: 12px; padding: 5px 8px;
}
.pix-note-blockdlg input:focus { outline: 1px solid ${BRAND}; outline-offset: -1px; }
.pix-note-blockdlg .dlgfooter { display: flex; justify-content: flex-end; gap: 6px; margin-top: 10px; }

/* ── Button Design dialog ─────────────────────────────────
   A superset of the normal block dialog with a live preview
   pill, an icon segmented control, and on/off toggles for
   the optional folder and size fields. */
.pix-note-btndesign { min-width: 440px; }

/* Live preview pill — centred, with a subtle framed container so it
   reads as a preview and not an already-inserted button. The pill itself
   uses the existing .pix-note-dl / vp / rm rules (extended to target
   .pix-note-prevwrap ancestors above), so styling stays in sync. */
.pix-note-prevwrap {
  /* Match the on-canvas layout: block flow, left-aligned. Preview is
     WYSIWYG — whatever position/alignment you see here is what the
     pill gets when inserted into the note body. */
  display: block;
  padding: 14px;
  background: #0f0f0f;
  border: 1px dashed #333;
  border-radius: 4px;
  margin-bottom: 12px;
  text-align: left;
}
.pix-note-prevwrap a.pix-note-dl,
.pix-note-prevwrap a.pix-note-yt,
.pix-note-prevwrap a.pix-note-discord,
.pix-note-prevwrap a.pix-note-vp,
.pix-note-prevwrap a.pix-note-rm,
.pix-note-prevwrap a.pix-note-btn-plain {
  cursor: default;
  pointer-events: none;
  font-size: 12px;
}
.pix-note-prevwrap .pix-note-folderhint {
  margin-top: 6px;
}

/* Icon segmented control — three "tabs" with icon + label, active
   tab glows in the accent colour. */
.pix-note-iconpick {
  display: flex;
  gap: 4px;
  padding: 4px;
  background: #0f0f0f;
  border: 1px solid #2a2a2a;
  border-radius: 5px;
  margin-bottom: 12px;
}
.pix-note-iconpick button {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 6px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  color: #888;
  font-family: inherit;
  font-size: 10.5px;
  cursor: pointer;
  transition: background 120ms, color 120ms, border-color 120ms;
}
.pix-note-iconpick button:hover { background: rgba(255,255,255,.04); color: #ccc; }
.pix-note-iconpick button.active {
  background: rgba(246,103,68,.15);
  border-color: ${BRAND};
  color: ${BRAND};
}
.pix-note-iconpick button .ico {
  display: inline-block;
  width: 20px; height: 20px;
  background-color: currentColor;
  -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat;
  -webkit-mask-position: center;  mask-position: center;
  -webkit-mask-size: contain;     mask-size: contain;
  pointer-events: none;
}
.pix-note-iconpick button .ico-lbl { line-height: 1; }

/* Toggle switch — pill-shaped background + sliding circle.
   Gray when off, accent orange when on. The whole row is clickable. */
.pix-note-optrow {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 2px 6px;
  margin-top: 4px;
  border-top: 1px solid #2a2a2a;
  cursor: pointer;
  user-select: none;
}
.pix-note-optrow:hover .lbl { color: #ddd; }
.pix-note-optrow .lbl {
  font-size: 11px;
  font-weight: 600;
  color: #bbb;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  transition: color 120ms;
}
.pix-note-toggle {
  position: relative;
  width: 32px; height: 16px;
  background: #555;
  border-radius: 9px;
  transition: background 160ms;
  flex-shrink: 0;
}
.pix-note-toggle.on { background: ${BRAND}; }
.pix-note-toggle::after {
  content: "";
  position: absolute;
  top: 2px; left: 2px;
  width: 12px; height: 12px;
  background: #fff;
  border-radius: 50%;
  transition: left 160ms;
}
.pix-note-toggle.on::after { left: 18px; }

/* Optional-field input row — sits under a toggle header. Folder row has
   an inline folder icon prefix. Both grey out when their toggle is off. */
.pix-note-optinput {
  display: flex; align-items: center; gap: 8px;
  padding: 4px 2px 2px;
  transition: opacity 160ms;
}
.pix-note-optinput input {
  flex: 1;
  background: #0f0f0f; border: 1px solid #333; border-radius: 3px;
  color: #ddd; font-size: 12px; padding: 5px 8px;
  font-family: inherit;
}
.pix-note-optinput input:focus { outline: 1px solid ${BRAND}; outline-offset: -1px; }
.pix-note-optinput.disabled { opacity: 0.35; pointer-events: none; }
.pix-note-optinput .folderico {
  display: inline-block;
  width: 16px; height: 16px;
  background-color: #bbb;
  -webkit-mask: url(${pixAsset("icons/ui/folder.svg")}) no-repeat center / contain;
          mask: url(${pixAsset("icons/ui/folder.svg")}) no-repeat center / contain;
  flex-shrink: 0;
}

/* -- Edit-in-place floating pencil ----------------------------------- */
.pix-note-pencil {
  position: absolute;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: ${BRAND};
  color: #fff;
  cursor: pointer;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 120ms ease-out;
}
.pix-note-pencil { pointer-events: none; }
.pix-note-pencil.visible { opacity: 0.95; pointer-events: auto; }
.pix-note-pencil.visible:hover { opacity: 1; }
.pix-note-pencil img {
  width: 12px;
  height: 12px;
  filter: brightness(0) invert(1);
  pointer-events: none;
}

/* ── Grid (table) block ───────────────────────────────────────────── */
/* Scoped to both the on-canvas body and the editor interior so it
   looks identical in both. table-layout: fixed so columns share width
   equally and long cell content wraps inside its column rather than
   stretching the table across the note's width. */
.pix-note-body table.pix-note-grid,
.pix-note-editarea table.pix-note-grid {
  border-collapse: collapse;
  width: 100%;
  table-layout: fixed;
  margin: 8px 0;
  font-size: 13px;
  word-wrap: break-word;
}
.pix-note-body table.pix-note-grid th,
.pix-note-body table.pix-note-grid td,
.pix-note-editarea table.pix-note-grid th,
.pix-note-editarea table.pix-note-grid td {
  /* Per-instance border colour comes from --pix-note-grid-border on
     the <table> (set by the grid picker). Falls back to the toolbar
     Ln picker for grids authored before per-instance colours. */
  border: 1px solid var(--pix-note-grid-border, var(--pix-note-line, ${BRAND}));
  padding: 6px 8px;
  vertical-align: middle;
  word-wrap: break-word;
  overflow-wrap: anywhere;
  text-align: center;
}
.pix-note-body table.pix-note-grid thead th,
.pix-note-editarea table.pix-note-grid thead th {
  /* Per-instance header background — falls back to the previous
     hardcoded dark grey for older grids without the custom prop. */
  background: var(--pix-note-grid-header-bg, #1a1a1a);
  color: #fff;
  font-weight: 700;
  border-bottom: 2px solid var(--pix-note-grid-border, var(--pix-note-line, ${BRAND}));
}

/* ── Grid insert dialog (preview + steppers) ──────────────────────── */
/* Preview wrap: legacy anchored dialog (.pix-note-griddlg) AND new
   centred modal (.pix-note-gridmodal). Same look, two host classes. */
.pix-note-griddlg .pix-note-prevwrap,
.pix-note-gridmodal .pix-note-prevwrap {
  display: block;
  text-align: left;
  padding: 8px 0;
}
.pix-note-gridprev {
  display: grid;
  gap: 3px;
  width: 100%;
  min-height: 60px;
  padding: 4px;
  background: #1a1a1a;
  border: 1px solid #333;
  border-radius: 4px;
}
.pix-note-gridprevcell {
  height: 14px;
  background: #2a2a2a;
  border: 1px solid #333;
  border-radius: 2px;
}
.pix-note-gridprevcell.head {
  background: #333;
  border-bottom: 2px solid var(--pix-note-line, ${BRAND});
}
.pix-note-stepper {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}
.pix-note-step {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid #444;
  border-radius: 3px;
  background: #1f1f1f;
  color: #e4e4e4;
  cursor: pointer;
  font-size: 14px;
  line-height: 1;
}
.pix-note-step:hover:not(:disabled) { background: #2a2a2a; border-color: ${BRAND}; }
.pix-note-step:disabled { opacity: 0.4; cursor: not-allowed; }
.pix-note-stepnum {
  min-width: 20px;
  text-align: center;
  color: #fff;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

  `;
  document.head.appendChild(s);
}
