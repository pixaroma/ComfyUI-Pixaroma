// The pictures a node DRAWS IN THE BROWSER at Run (Props, Load 3D) on their way to temp/<subfolder>.
//
// Their names are DETERMINISTIC (a hash of what is drawn), so the prompt is identical run to run and ComfyUI's cache
// holds, also after a page reload. ComfyUI overwrites a file of the same name because we ask it to. A HOSTED ComfyUI
// may not: Floyo keeps the older file and stores ours as "props_<key> (1).png". Python takes only our own names, so
// the Run stopped with "the image picture was not found" (2026-12-18, every failed run there). So: ask for the
// deterministic name first, and only when the server renames it, send the pictures again under a fresh random key.

import { api } from "../../../scripts/api.js";

/** 16 random hex digits, the same shape as a render key, so Python's name check takes it.
 *  getRandomValues also works on a plain http LAN address (crypto.randomUUID does not). */
function freshKey() {
  return [...crypto.getRandomValues(new Uint32Array(2))].map((n) => n.toString(16).padStart(8, "0")).join("");
}

/** @returns {Promise<string|null>} "sub/name.png [temp]", or null when the server stored it under another name. */
async function uploadOne(blob, filename, subfolder) {
  const body = new FormData();
  body.append("image", blob, filename);
  body.append("type", "temp");
  body.append("subfolder", subfolder);
  body.append("overwrite", "true");
  const res = await api.fetchApi("/upload/image", { method: "POST", body });
  if (res.status !== 200) throw new Error(`the upload answered ${res.status}`);
  const data = await res.json();
  // Floyo answers with the stored PATH ("temp/<subfolder>/<file>"), core with the file name
  if (String(data?.name || filename).split("/").pop() !== filename) return null;
  return `${data?.subfolder || subfolder}/${filename} [temp]`;
}

async function uploadSet(shot, passes, key, nameOf, subfolder) {
  const names = {};
  for (const p of passes) {
    names[p] = await uploadOne(shot[p], nameOf(key, p), subfolder);
    if (!names[p]) return null;
  }
  return names;
}

/** Upload the drawn pictures of one node.
 *  @param {object} shot  pass -> Blob, holding every pass of `all`
 *  @param {string[]} passes  what to send now   @param {string[]} all  what to send if a fresh key is needed
 *  @param {string} key  the render key   @param {(key: string, pass: string) => string} nameOf  the file name
 *  @returns {Promise<{key: string, names: object}>}  `key` differs from the one given when the server renamed a file:
 *  then every name uploaded before under the old key is void (the pictures of one Run share ONE key). */
export async function uploadRunPictures(shot, passes, all, key, nameOf, subfolder) {
  const names = await uploadSet(shot, passes, key, nameOf, subfolder);
  if (names) return { key, names };
  const fresh = freshKey();
  const again = await uploadSet(shot, all, fresh, nameOf, subfolder);
  if (!again) throw new Error("this server stores the pictures under other names");
  return { key: fresh, names: again };
}
