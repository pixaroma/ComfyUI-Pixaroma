// The REAL size of a preview picture held in `node.imgs`.
//
// Why this exists (Discord report 2026-12-13, "Incorrect image size values for all resize / load image nodes in
// Nodes 2.0"): frontend 1.61 added the setting "Downscale large image previews"
// (`Comfy.Node.DownscaleImagePreviews`, ON by default). In Nodes 2.0 a picture bigger than 1024 px is shown on its
// node as a COPY at most 1024 px on its longest side, and core's ImagePreview.vue puts THAT <img> into `node.imgs`
// (`nodeOutputStore.syncLegacyNodeImgs`, on every load of its main image, our own loaders included: their hidden
// native preview still runs). Its naturalWidth is the copy's, so a 1920x840 picture read 1024x448 on every
// Pixaroma size card. Classic never downscales; the copy can still sit in `node.imgs` after a switch to Classic.
//
// Core marks such an <img> with `data-full-src` = the ORIGINAL's /view URL. Core's own "1920 x 840" label reads
// the size its downscale worker measured, which is not reachable from outside, so the original's size is read
// here once by loading that URL into a detached Image (the browser already fetched it for the downscale), cached
// per URL. Until it arrives the answer is null, which every reader already treats as "not known yet".
//
// Read sizes through `previewImageSize(img)`, never `img.naturalWidth`, wherever the <img> came from `node.imgs`.

import { app } from "../../../scripts/app.js";

const MAX_CACHED = 64;
const FAILED = Object.freeze({ failed: true });
const sizes = new Map();    // original URL -> frozen {w, h} | FAILED
const waiting = new Map();  // original URL -> Set of onReady callbacks

// Is this copy (still) a downscale of a picture of size `known`? An undecoded copy cannot say: trust the cache.
function copyMatches(img, known) {
  const cw = img.naturalWidth || 0, ch = img.naturalHeight || 0;
  if (cw <= 0 || ch <= 0) return true;
  const s = Math.max(cw, ch) / Math.max(known.w, known.h);
  return Math.abs(cw - known.w * s) <= 1.5 && Math.abs(ch - known.h * s) <= 1.5;
}

function finish(url, value) {
  sizes.set(url, value);
  while (sizes.size > MAX_CACHED) sizes.delete(sizes.keys().next().value);
  const callbacks = waiting.get(url);
  waiting.delete(url);
  for (const cb of callbacks || []) { try { cb(); } catch { /* one reader's error must not stop the others */ } }
  // Classic paints its cards on the canvas: a repaint picks the new answer up.
  try { app.graph?.setDirtyCanvas?.(true, true); } catch { /* no graph yet */ }
}

/**
 * `{ w, h }` of the picture an <img> from `node.imgs` stands for, or null when it is not known (yet).
 * `onReady` (optional): called once when an answer that was pending arrives; the same function passed again
 * while it waits is not queued twice, so pass a STABLE function (a per-node hook), not a new arrow per call.
 */
export function previewImageSize(img, onReady) {
  if (!img || typeof img !== "object") return null;
  const full = img.dataset?.fullSrc;
  if (!full) {
    const w = Math.trunc(img.naturalWidth || 0);
    const h = Math.trunc(img.naturalHeight || 0);
    return w > 0 && h > 0 ? { w, h } : null;
  }
  const known = sizes.get(full);
  // Core's full URL has no cache-buster, so a file replaced under the same name keeps its URL. Core's worker
  // makes the copy with Math.round of each side (downscaleImage.worker.ts), so a copy more than 1.5 px away from
  // the cached size scaled to the copy's longest side is a newer picture: read it again.
  if (known && known !== FAILED && !copyMatches(img, known)) sizes.delete(full);
  else if (known) return known === FAILED ? null : known;
  let callbacks = waiting.get(full);
  if (!callbacks) {
    callbacks = new Set();
    waiting.set(full, callbacks);
    const probe = new Image();
    probe.decoding = "async";
    probe.onload = () => {
      const w = Math.trunc(probe.naturalWidth || 0);
      const h = Math.trunc(probe.naturalHeight || 0);
      finish(full, w > 0 && h > 0 ? Object.freeze({ w, h }) : FAILED);
    };
    probe.onerror = () => finish(full, FAILED);
    probe.src = full;
  }
  if (typeof onReady === "function") callbacks.add(onReady);
  return null;
}

/**
 * The same answer for code that can wait (an editor opening, a Run being queued): resolves with `{ w, h }`, or
 * null when it cannot be known (an undecoded <img> with no `data-full-src`, a picture that failed to load).
 */
export function previewImageSizeAsync(img) {
  return new Promise((resolve) => {
    let done = false;
    const once = (v) => { if (!done) { done = true; resolve(v); } };
    const d = previewImageSize(img, () => once(previewImageSize(img)));
    const full = img && typeof img === "object" ? img.dataset?.fullSrc : null;
    // Only a read still in flight answers later; a known size, a FAILED one or a plain <img> answers now.
    if (d || !full || !waiting.has(full)) once(d);
  });
}

/**
 * The URL of the ORIGINAL picture behind a `node.imgs` entry: a downscaled copy's `data-full-src`, else its own
 * `src`. An editor that LOADS the upstream picture as its source (crop, mask, text, layout) must use this, or in
 * Nodes 2.0 it works on the <=1024 px copy and its pixel coordinates no longer match the picture the Run gets.
 * A string entry is returned as it is.
 */
export function previewSourceUrl(img) {
  if (!img) return null;
  if (typeof img === "string") return img;
  return img.dataset?.fullSrc || img.src || null;
}
