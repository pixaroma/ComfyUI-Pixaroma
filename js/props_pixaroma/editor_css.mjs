// Props Pixaroma - the full-screen editor's CSS (prefix pix-ppe-). Inside the framework's overlay (.pxf-overlay), so
// the accent is the framework's --pxf-accent. No backticks and no // comments inside the literal (#35).
let _done = false;
export function injectEditorCSS() {
  if (_done) return;
  _done = true;
  const F = "ui-sans-serif,system-ui,sans-serif";
  const A = "var(--pxf-accent, #f66744)";
  const css = `
.pix-ppe-left{display:flex;flex-direction:column;gap:10px;padding:10px 10px 10px 12px;min-height:0;height:100%;box-sizing:border-box;}
.pix-ppe-h{color:#9a9a9a;font:600 10.5px ${F};letter-spacing:.5px;text-transform:uppercase;margin:0 0 6px;}
.pix-ppe-scene{flex:0 0 auto;}
.pix-ppe-objs{display:flex;flex-direction:column;gap:3px;max-height:180px;overflow:auto;}
.pix-ppe-obj{display:flex;align-items:center;gap:8px;height:30px;box-sizing:border-box;padding:0 6px 0 9px;background:#1d1d1d;border:1px solid #333;border-radius:4px;color:#ccc;font:12px ${F};cursor:pointer;}
.pix-ppe-obj:hover{border-color:${A};}
.pix-ppe-obj.on{background:${A};border-color:${A};color:#fff;}
.pix-ppe-obj .d{flex:0 0 auto;width:8px;height:8px;border-radius:50%;background:currentColor;opacity:.7;}
.pix-ppe-obj .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.pix-ppe-obj .x{flex:0 0 auto;width:22px;height:22px;border-radius:3px;border:none;background:none;color:inherit;opacity:.75;font:12px ${F};cursor:pointer;}
.pix-ppe-obj .x:hover{opacity:1;background:rgba(0,0,0,.25);}
.pix-ppe-add{margin-top:6px;width:100%;height:28px;box-sizing:border-box;background:#1d1d1d;border:1px dashed #555;border-radius:4px;color:#bbb;font:12px ${F};cursor:pointer;}
.pix-ppe-add:hover{border-color:${A};color:#fff;}
.pix-ppe-add:disabled{opacity:.45;cursor:default;}
.pix-ppe-libwrap{flex:1 1 0;min-height:0;display:flex;flex-direction:column;}
.pix-ppe-libwrap .pix-pps-lib{--pps-card:86px;}
.pix-ppe-mid{position:absolute;inset:0;display:flex;flex-direction:column;}
.pix-ppe-view{position:relative;flex:1 1 0;min-height:120px;overflow:hidden;cursor:grab;touch-action:none;outline:none;}
.pix-ppe-view.dragging{cursor:grabbing;}
.pix-ppe-view.moving{cursor:move;}
.pix-ppe-view.turning{cursor:ew-resize;}
.pix-ppe-view canvas{position:absolute;display:block;box-shadow:0 0 0 1px rgba(255,255,255,.08);}
.pix-ppe-hint{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);max-width:calc(100% - 24px);box-sizing:border-box;background:rgba(0,0,0,.62);color:#ddd;border-radius:4px;padding:4px 10px;font:11px/1.35 ${F};pointer-events:none;text-align:center;text-wrap:balance;width:max-content;transition:opacity .4s;}
.pix-ppe-hint.gone{opacity:0;}
.pix-ppe-bar{flex:0 0 auto;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px 14px;padding:8px 10px;border-top:1px solid #2a2c2e;background:#161718;}
.pix-ppe-grp{display:flex;gap:3px;align-items:center;}
.pix-ppe-grp[hidden]{display:none;}
.pix-ppe-btn{height:26px;box-sizing:border-box;margin:0;padding:0 9px;background:#1d1d1d;border:1px solid #444;border-radius:4px;color:#aaa;font:12px ${F};cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;}
.pix-ppe-btn:hover{border-color:${A};color:#ddd;}
.pix-ppe-btn.on{background:${A};border-color:${A};color:#fff;}
.pix-ppe-btn:disabled{opacity:.45;cursor:default;border-color:#444;color:#aaa;}
.pix-ppe-btn .sw{width:13px;height:13px;border-radius:50%;border:1px solid rgba(255,255,255,.35);}
.pix-ppe-num{height:26px;box-sizing:border-box;display:inline-flex;align-items:center;gap:6px;background:#1d1d1d;border:1px solid #444;border-radius:4px;padding:0 8px;}
.pix-ppe-num:focus-within{border-color:${A};}
.pix-ppe-num b{color:${A};font:600 12px ${F};}
.pix-ppe-num input{width:44px;margin:0;padding:0;background:none;border:none;outline:none;text-align:right;color:${A};font:12px ${F};}
.pix-ppe-pre{flex:0 0 auto;border-top:1px solid #2a2c2e;background:#141516;padding:8px 10px 10px;}
.pix-ppe-strip{display:flex;gap:8px;overflow-x:auto;overflow-y:hidden;padding-bottom:4px;}
.pix-ppe-pcard{flex:0 0 92px;min-width:0;width:92px;display:flex;flex-direction:column;gap:3px;padding:3px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);border-radius:6px;color:#ccc;font:11px ${F};cursor:pointer;text-align:center;}
.pix-ppe-pcard:hover{border-color:${A};}
.pix-ppe-pcard.on{border-color:${A};box-shadow:0 0 0 1px ${A} inset;color:#fff;}
.pix-ppe-pcard .th{width:100%;aspect-ratio:4/5;border-radius:4px;overflow:hidden;background:#b4b4b8;}
.pix-ppe-pcard .th img{width:100%;height:100%;object-fit:cover;display:block;}
.pix-ppe-pcard .nm{min-width:0;height:2.5em;line-height:1.25;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow-wrap:anywhere;}
.pix-ppe-pcard.mine .th{display:flex;align-items:center;justify-content:center;}
.pix-ppe-right{flex:1 1 0;min-height:0;overflow-y:auto;overflow-x:hidden;padding:12px 14px 12px 12px;display:flex;flex-direction:column;gap:12px;}
.pix-ppe-cap{display:flex;align-items:baseline;gap:10px;}
.pix-ppe-cap b{font:600 14px ${F};color:#eee;}
.pix-ppe-cap span{color:#888;font:11px ${F};}
.pix-ppe-tabs{display:flex;flex-wrap:wrap;gap:3px;}
.pix-ppe-tab{position:relative;height:26px;box-sizing:border-box;padding:0 12px;background:#1d1d1d;border:1px solid #444;border-radius:4px;color:#aaa;font:12px ${F};cursor:pointer;}
.pix-ppe-tab:hover{border-color:${A};color:#ddd;}
.pix-ppe-tab.on{background:${A};border-color:${A};color:#fff;}
.pix-ppe-tab .n{position:absolute;top:3px;right:3px;width:5px;height:5px;border-radius:50%;background:${A};display:none;}
.pix-ppe-tab.on .n{background:#fff;}
.pix-ppe-tab.dirty .n{display:block;}
.pix-ppe-tab.lit{box-shadow:0 0 0 2px rgba(246,103,68,.55);}
.pix-ppe-rows{display:flex;flex-direction:column;gap:7px;}
.pix-ppe-row{display:grid;grid-template-columns:150px minmax(0,1fr) 58px;gap:8px;align-items:center;transition:background .5s;}
.pix-ppe-row.lit{background:rgba(246,103,68,.18);border-radius:4px;}
.pix-ppe-row .l{position:relative;color:#ccc;font:12px ${F};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:default;padding-left:10px;}
.pix-ppe-row.changed .l::before{content:"";position:absolute;left:0;top:50%;width:5px;height:5px;margin-top:-2.5px;border-radius:50%;background:${A};}
.pix-ppe-row.off{opacity:.42;}
.pix-ppe-row input[type=range]{width:100%;margin:0;accent-color:${A};cursor:pointer;}
.pix-ppe-row .num{width:100%;box-sizing:border-box;height:24px;background:#1d1d1d;border:1px solid #444;border-radius:4px;color:#e0e0e0;font:12px ${F};padding:0 5px;text-align:right;outline:none;}
.pix-ppe-row .num:focus{border-color:${A};}
.pix-ppe-row.choice{grid-template-columns:150px minmax(0,1fr);}
.pix-ppe-row.choice.stack{grid-template-columns:1fr;}
.pix-ppe-chips{display:grid;gap:3px;}
.pix-ppe-chip{min-width:0;height:26px;box-sizing:border-box;margin:0;padding:0 6px;background:#1d1d1d;border:1px solid #444;border-radius:4px;color:#aaa;font:11.5px ${F};cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.pix-ppe-chip:hover{border-color:${A};color:#ddd;}
.pix-ppe-chip.on{background:${A};border-color:${A};color:#fff;}
.pix-ppe-chip:disabled{cursor:default;}
.pix-ppe-row.tiles{grid-template-columns:1fr;}
.pix-ppe-row.tiles .pix-ppe-chip{height:auto;padding:3px 3px 4px;display:flex;flex-direction:column;gap:3px;white-space:normal;line-height:1.2;}
.pix-ppe-row.tiles .pix-ppe-chip img{width:100%;aspect-ratio:1;border-radius:3px;background:#b4b4b8;display:block;}
.pix-ppe-note{color:#8f8f8f;font:11px ${F};margin:-3px 0 0 160px;}
.pix-ppe-acts{display:flex;gap:6px;}
.pix-ppe-acts .pix-ppe-btn{flex:1;justify-content:center;min-width:0;}
.pix-ppe-save{display:flex;gap:6px;}
.pix-ppe-save input{flex:1;min-width:0;height:26px;box-sizing:border-box;background:#1d1d1d;border:1px solid #444;border-radius:4px;color:#e0e0e0;font:12px ${F};padding:0 8px;outline:none;}
.pix-ppe-save input:focus{border-color:${A};}
.pix-ppe-btn.pri{background:${A};border-color:${A};color:#fff;}
.pix-ppe-texts{display:flex;flex-direction:column;gap:6px;}
.pix-ppe-fold{display:flex;align-items:center;gap:6px;width:100%;height:26px;box-sizing:border-box;margin:0;padding:0 8px 0 6px;background:#1d1d1d;border:1px solid #333;border-radius:4px;color:#9a9a9a;font:600 10.5px ${F};letter-spacing:.5px;text-transform:uppercase;cursor:pointer;text-align:left;}
.pix-ppe-fold:hover{border-color:${A};color:#ddd;}
.pix-ppe-fold:focus-visible{outline:2px solid ${A};outline-offset:1px;}
.pix-ppe-fold .chev{display:inline-block;width:12px;font-size:12px;line-height:1;text-align:center;transition:transform .15s;}
.pix-ppe-texts.open .pix-ppe-fold .chev{transform:rotate(90deg);}
.pix-ppe-fold .t{flex:1;min-width:0;}
.pix-ppe-fold .s{color:#888;font:11px ${F};letter-spacing:0;text-transform:none;}
.pix-ppe-fold:hover .s{color:#ddd;}
.pix-ppe-tbody{display:none;flex-direction:column;gap:6px;}
.pix-ppe-texts.open .pix-ppe-tbody{display:flex;}
.pix-ppe-ro{background:#2d2d2d;border:1px solid #3a3a3a;border-radius:4px;color:#d8d8d8;font:12px/1.4 ${F};padding:6px 8px;user-select:text;white-space:pre-wrap;}
.pix-ppe-ro .k{display:block;color:#8f8f8f;font:600 10.5px ${F};letter-spacing:.4px;margin-bottom:2px;}
.pix-ppe-xf{display:flex;flex-direction:column;gap:7px;}
`;
  const s = document.createElement("style");
  s.textContent = css;
  document.head.appendChild(s);
}
