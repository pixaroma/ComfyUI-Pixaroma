// Keep the normal slot layout on the nodes whose controls sit ON the output dots
// (Nodes 2.0 only, and only while another pack's layout switch is on).
//
// comfyui-cable-management (vtokic) has a setting, "Cable Management node
// features", that moves every node's outputs to the bottom: it puts
// `cablemanagement-layout` on <body>, sets core's slot block to
// `display: contents` and gives the output column `order: 99`. Most of our nodes
// look right that way. These do not, because part of their face is placed by that
// slot block, measured in Nodes 2.0 (Discord report, 2026-12):
//   Resolution, Sizes        the Normal | Big switch and the batch stepper
//                            landed outside the node (a box that is `contents`
//                            has no size to measure)
//   Props                    the search and the pickers floated above the node
//   Portrait Landscape       the top row stretched over the whole node and lay
//                            on top of the buttons
//   Control Panel, Dropdown  each dot belongs to a row of the face, and left it
// So those nodes, and only those, keep core's own layout. Nothing matches when the
// other pack is not installed or its switch is off.
//
// Longest Side broke like Portrait Landscape but must NOT keep core's layout: that
// pack also lays a "pass-through" pin over the right edge of every wired INPUT row,
// which there is exactly our `image` OUTPUT dot. A wire pulled from it would carry
// the original picture instead of the resized one, with nothing to show it. So its
// outputs go to the bottom like everywhere else and its top row becomes an ordinary
// row under the input (the rule is in js/longest_side/ui.mjs). Any node with an input
// dot on an output's row: same choice (Prompt Each, in js/prompt_each/ui.mjs).
//
// A NEW node that puts a control beside or on the output dots: add its class here.
// Core's own block is `display:flex`, its columns `order:0` (frontend 1.61).
// Full story: .claude/patterns/_nodes2-migration.md "Another pack moves the outputs".

const KEEP = [
  ".pix-res-scale", // Resolution: Normal | Big
  ".pix-lb-band", // Resolution + Sizes: batch (js/shared/latent_batch.mjs)
  ".pix-pl-toprow", // Portrait Landscape
  ".pix-pps-band", // Props
  ".pix-sld-row", // Control Panel (Sliders)
  ".pix-dd-row", // Dropdown
].join(",");

try {
  const body = `body.cablemanagement-layout .lg-node [data-testid^="node-body-"]:has(${KEEP})`;
  const s = document.createElement("style");
  s.id = "pix-slot-layout";
  s.textContent =
    `${body} > div:has(> .ml-auto) { display:flex; }` +
    `${body} > div > .ml-auto, ${body} > .mt-auto { order:0; }`;
  document.head.appendChild(s);
} catch {
  /* no style = the other pack's layout applies, as before */
}
