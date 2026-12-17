// Prompt Presets gallery styles (pixaroma-ui tokens: 4 px controls, 6-8 px windows, #1d1d1d / #444 idle,
// accent border on hover, accent fill when selected; NO backticks or // comments inside this literal, UI#36).
const A = "var(--pix-acc,#f66744)";
export const GALLERY_CSS = `
.pix-pgal{position:fixed;inset:0;z-index:10030;background:rgba(0,0,0,.6);font-family:'Segoe UI',system-ui,sans-serif;
  color:#ddd;font-size:13px}
.pix-pgal-win{position:absolute;inset:3vh 3vw;background:#1f1f1f;border:1px solid #444;border-radius:8px;
  box-shadow:0 18px 50px rgba(0,0,0,.6);display:flex;flex-direction:column;overflow:hidden}
.pix-pgal-top{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #333;flex-wrap:wrap}
.pix-pgal-title{font-size:15px;white-space:nowrap;margin-right:6px}
.pix-pgal-title span{color:${A};font-weight:600}
.pix-pgal-note{font-size:12px;color:${A};margin-top:2px}
.pix-pgal-q{flex:1 1 220px;min-width:160px;height:28px;box-sizing:border-box;padding:0 10px;background:#1d1d1d;
  border:1px solid #444;border-radius:4px;color:#e0e0e0;font:inherit;outline:none}
.pix-pgal-q:focus{border-color:${A}}
.pix-pgal-chips{display:flex;gap:4px;flex-wrap:wrap}
.pix-pgal-chips button,.pix-pgal-b,.pix-pgal-ord button{height:28px;box-sizing:border-box;padding:0 10px;background:#1d1d1d;
  border:1px solid #444;border-radius:4px;color:#aaa;cursor:pointer;font:inherit;white-space:nowrap}
.pix-pgal-chips button:hover,.pix-pgal-b:hover,.pix-pgal-ord button:hover{border-color:${A};color:#ddd}
.pix-pgal-chips button.is-sel,.pix-pgal-ord button.is-sel{background:${A};border-color:${A};color:#fff}
.pix-pgal-chips button.is-zero{opacity:.45;cursor:default}
.pix-pgal-chips button.is-zero:hover{border-color:#444;color:#aaa}
.pix-pgal-b.is-primary{background:${A};border-color:${A};color:#fff}
/* A button that deletes is red (the user 12-15), the same reds as the window's close button; full red on hover. */
.pix-pgal-b.is-danger{background:#3a1d1d;border-color:#6a2c2c;color:#f0b0b0}
.pix-pgal-b.is-danger:hover{background:#d93523;border-color:#d93523;color:#fff}
.pix-pgal-size{display:flex;align-items:center;gap:6px;color:#999;font-size:12px}
.pix-pgal-size input{width:90px;accent-color:${A}}
.pix-pgal-x{width:28px;height:28px;border-radius:4px;border:1px solid #6a2c2c;background:#3a1d1d;color:#f0b0b0;cursor:pointer;font-size:14px}
.pix-pgal-x:hover{background:#b33;border-color:#b33;color:#fff}
.pix-pgal-body{flex:1 1 auto;display:flex;min-height:0}
.pix-pgal-side{flex:0 0 250px;overflow-y:auto;border-right:1px solid #333;padding:8px;box-sizing:border-box}
.pix-pgal-ord{display:flex;gap:2px;margin-bottom:6px;align-items:center}
.pix-pgal-ord button{flex:1 1 0;height:24px;padding:0 4px;font-size:12px}
.pix-pgal-pord span{color:#888;font-size:11px;margin-right:4px}
.pix-pgal-grp{margin:10px 4px 4px;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:.05em}
.pix-pgal-grp-own{color:${A};font-weight:600}   /* our own picks stand out (the user, 2026-12-17) */
.pix-pgal-cat{display:flex;align-items:center;gap:6px;padding:5px 8px;border-radius:4px;cursor:pointer;min-height:24px}
.pix-pgal-cat:hover{background:rgba(255,255,255,.06)}
.pix-pgal-cat.is-sel{background:${A};color:#fff}
.pix-pgal-cat.is-sel .pix-pgal-cat-n{color:#fff}
.pix-pgal-cat-l{flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pix-pgal-cat-n{color:#888;font-size:12px}
/* Hidden (12-15): the place under Recent in italics, a hidden category dimmed like a hidden card. */
.pix-pgal-cat.is-hidden-place .pix-pgal-cat-l{font-style:italic}
.pix-pgal-cat.is-off:not(.is-sel){opacity:.6}
.pix-pgal-mv{display:flex;gap:2px}
.pix-pgal-mv button{width:24px;height:24px;padding:0;border:1px solid #444;border-radius:4px;background:#1d1d1d;color:#aaa;
  cursor:pointer;font-size:9px}
.pix-pgal-mv button:hover{border-color:${A};color:#ddd}
.pix-pgal-newcat{margin:10px 4px;height:28px;width:calc(100% - 8px);background:#1d1d1d;border:1px dashed #555;
  border-radius:4px;color:#aaa;cursor:pointer;font:inherit}
.pix-pgal-newcat:hover{border-color:${A};color:#ddd}
.pix-pgal-main{flex:1 1 auto;display:flex;flex-direction:column;min-width:0}
.pix-pgal-head{display:flex;align-items:center;gap:8px;padding:10px 14px 4px;flex-wrap:wrap}
.pix-pgal-h-t{font-size:15px;font-weight:600;flex:1 1 auto}
.pix-pgal-h-t span{color:#888;font-weight:400;font-size:13px;margin-left:6px}
.pix-pgal-h-b{display:flex;gap:6px}
.pix-pgal-h-note{color:#999;font-size:12px}
.pix-pgal-grid{flex:1 1 auto;overflow-y:auto;padding:8px 14px 60px;display:grid;
  grid-template-columns:repeat(auto-fill,minmax(var(--pix-pgal-card,150px),1fr));gap:12px;align-content:start;
  grid-auto-rows:max-content}
.pix-pgal-card{background:#262626;border:1px solid #333;border-radius:6px;overflow:hidden;cursor:pointer;outline:none}
.pix-pgal-card:hover,.pix-pgal-card:focus-visible{border-color:${A}}
.pix-pgal-card.is-cur{border-color:${A};box-shadow:0 0 0 1px ${A}}
.pix-pgal-card.is-hidden{opacity:.5}
.pix-pgal-pic{position:relative;aspect-ratio:1;background:#151515;display:flex;align-items:center;justify-content:center;
  color:#666;font-size:12px}
.pix-pgal-pic img{width:100%;height:100%;object-fit:cover;display:block}
.pix-pgal-star,.pix-pgal-more{position:absolute;top:5px;width:26px;height:26px;border-radius:4px;border:0;
  background:rgba(0,0,0,.55);color:#ddd;cursor:pointer;font-size:14px;line-height:1;padding:0;opacity:0}
.pix-pgal-star{left:5px}
.pix-pgal-more{right:5px}
.pix-pgal-card:hover .pix-pgal-star,.pix-pgal-card:hover .pix-pgal-more,.pix-pgal-card:focus-within .pix-pgal-star,
.pix-pgal-card:focus-within .pix-pgal-more,.pix-pgal-star.is-on{opacity:1}
.pix-pgal-star.is-on{color:#ffc94d}
.pix-pgal-star:hover,.pix-pgal-more:hover{background:${A};color:#fff}
.pix-pgal-name{display:flex;align-items:center;gap:6px;padding:7px 8px 0;font-size:12.5px;font-weight:600}
.pix-pgal-name span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pix-pgal-sub{padding:2px 8px 8px 21px;font-size:11px;color:#8a8a8a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-height:14px}
.pix-pgal-empty{grid-column:1/-1;color:#888;padding:40px;text-align:center}
.pix-pgal-drawer{flex:0 0 380px;border-left:1px solid #333;overflow-y:auto;padding:12px 14px;box-sizing:border-box;
  display:flex;flex-direction:column;gap:8px;background:#1b1b1b}
.pix-pgal-drawer[hidden]{display:none}
.pix-pgal-drawer h3{margin:0 0 4px;font-size:15px}
.pix-pgal-drawer label{font-size:12px;color:#aaa;display:flex;flex-direction:column;gap:4px}
.pix-pgal-drawer input[type=text],.pix-pgal-drawer textarea{background:#1d1d1d;border:1px solid #444;border-radius:4px;
  color:#e0e0e0;padding:6px 8px;font-family:monospace;font-size:12px;outline:none;box-sizing:border-box;width:100%}
.pix-pgal-drawer textarea{min-height:64px;resize:vertical;line-height:1.35}
.pix-pgal-drawer input[type=text]:focus,.pix-pgal-drawer textarea:focus{border-color:${A}}
.pix-pgal-hint{font-size:11px;color:#888;line-height:1.4}
.pix-pgal-prev{font-family:monospace;font-size:12px;background:#2d2d2d;border:1px solid #3a3a3a;border-radius:4px;
  padding:6px 8px;color:#d8d8d8;white-space:pre-wrap;word-break:break-word;line-height:1.35}
.pix-pgal-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.pix-pgal-picbox{width:128px;height:128px;border-radius:6px;background:#151515;border:1px solid #333;overflow:hidden;
  display:flex;align-items:center;justify-content:center;color:#666;font-size:11px}
.pix-pgal-picbox img{width:100%;height:100%;object-fit:cover}
.pix-pgal-foot{display:flex;gap:8px;justify-content:flex-end;margin-top:6px}
.pix-pgal-foot button{min-width:86px}
.pix-pgal-undo{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);background:#2b2b2b;border:1px solid #555;
  border-radius:6px;padding:8px 10px 8px 14px;display:flex;gap:12px;align-items:center;box-shadow:0 8px 24px rgba(0,0,0,.5)}
.pix-pgal-undo[hidden],.pix-pgal-undo button[hidden]{display:none}
.pix-pgal-undo.is-warn{border-color:#a05a2c}
.pix-pgal-undo:not(:has(> button:not([hidden]))){padding-right:14px}
.pix-pgal-undo button{height:26px;padding:0 12px;border-radius:4px;border:1px solid ${A};background:transparent;color:${A};
  cursor:pointer;font:inherit}
.pix-pgal-undo button:hover{background:${A};color:#fff}
.pix-pgal-menu{position:fixed;z-index:10060;background:#181818;border:1px solid #555;border-radius:6px;padding:4px 0;
  box-shadow:0 8px 24px rgba(0,0,0,.55);display:flex;flex-direction:column;min-width:200px;font-family:'Segoe UI',system-ui,sans-serif}
.pix-pgal-menu button{text-align:left;background:transparent;border:0;color:#ddd;padding:7px 14px;cursor:pointer;font-size:13px}
.pix-pgal-menu button:hover{background:#2a2a2a}
.pix-pgal-menu button.is-danger{color:#f08a8a}
.pix-pgal-sep{height:1px;background:#2a2a2a;margin:4px 0}
.pix-pgal-imp{display:flex;flex-direction:column;gap:4px;max-height:40vh;overflow:auto;border:1px solid #333;border-radius:4px;padding:6px}
.pix-pgal-imp label{flex-direction:row !important;align-items:center;gap:8px !important;color:#ddd !important;font-size:13px !important}
.pix-pgal-imp input{accent-color:${A}}
`;
