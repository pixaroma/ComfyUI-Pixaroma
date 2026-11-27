"""Props Pixaroma - 3D props built from code (bottles, chairs, rocks, lamps...), shaped with sliders and presets.

The props are built and drawn in the BROWSER (js/props_pixaroma/, the vendored three.js; nothing is added to
Python). When Run is pressed, the graphToPrompt hook in js/props_pixaroma/index.js draws the pictures at the chosen
size, uploads them through ComfyUI's own /upload/image into temp/pixaroma_props, and injects their names, the props
in words and the size into the hidden PropsState input. Only what something downstream reads is drawn and sent, so a
change nothing reads never re-runs the graph. Load 3D and Pose Pixaroma work the same way (patterns/load-3d.md #1-#3).

A run started without the browser (a script, the API) has no pictures: the node says so, unless nothing reads them.

Pure helpers: _props_helpers.py.
"""
from __future__ import annotations

import os

import numpy as np
import torch
from PIL import Image

import folder_paths

from ._props_helpers import CAPTURE_SUBFOLDER, outputs_consumed, parse_state
from ._path_guard import is_path_under

CLASS = "PixaromaProps"
HIDDEN_INPUT = "PropsState"

_FROM_BROWSER = (" The node draws it in your browser at the moment you press Run, so run the workflow from the "
                 "ComfyUI page. If you did, wait until the node shows the prop and run it again.")
NO_PICTURE = "[Pixaroma] Props: the {} picture was not found." + _FROM_BROWSER
NO_TEXT = "[Pixaroma] Props: the prop in words was not sent." + _FROM_BROWSER
NO_SIZE = "[Pixaroma] Props: the width and height were not sent." + _FROM_BROWSER

# output indexes
_OUT = {"image": 0, "mask": 1, "depth": 2, "normal": 3, "zones": 4}


def _resolve_capture(name):
    """A picture name that already passed parse_state's pattern -> its file in temp/pixaroma_props, or None."""
    if not name:
        return None
    try:
        tmp = folder_paths.get_temp_directory()
        path = folder_paths.get_annotated_filepath(name)
    except Exception:
        return None
    if not tmp or not is_path_under(path, os.path.join(tmp, CAPTURE_SUBFOLDER)):
        return None
    return path if os.path.isfile(path) else None


def _blocked(message):
    """ComfyUI's own "this output cannot be used" marker, or None on a build without it."""
    try:
        from comfy_execution.graph_utils import ExecutionBlocker
    except Exception:
        return None
    return ExecutionBlocker(message)


def _load_image(path):
    with Image.open(path) as im:
        im.load()
        rgb = im.convert("RGB")
    arr = np.asarray(rgb, dtype=np.float32) / 255.0
    return torch.from_numpy(arr).unsqueeze(0)


def _load_mask(path):
    with Image.open(path) as im:
        im.load()
        grey = im.convert("L")
    arr = np.asarray(grey, dtype=np.float32) / 255.0
    return torch.from_numpy(arr).unsqueeze(0)


class PixaromaProps:
    DESCRIPTION = (
        "A library of 3D props built from code: bottles, vases, chairs, tables, lamps, rocks, plants, tools, toys "
        "and hundreds more, each with its own sliders and presets. Pick a prop on the node or open the full-screen "
        "editor to shape it, turn the camera, and add more props to one floor. Run gives you a clay picture of it "
        "for an edit model (FLUX.2 Klein, Qwen Image Edit, MOSS and the like) to turn into a photo, its mask, a "
        "depth and a normal picture, a zones picture with one flat colour per part, the props and the camera in "
        "words for your prompt, and the size as numbers. The pictures are made in your browser when you press "
        "Run, so run the workflow from the ComfyUI page."
    )

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            # Hidden, not required: a required STRING shows as a widget AND an input dot in Nodes 2.0 (Vue Compat
            # #9). The default matters: ComfyUI never fills a missing hidden input (an API prompt without it).
            "hidden": {
                HIDDEN_INPUT: ("STRING", {"default": "{}"}),
                "prompt": "PROMPT",
                "unique_id": "UNIQUE_ID",
            },
        }

    RETURN_TYPES = ("IMAGE", "MASK", "IMAGE", "IMAGE", "IMAGE", "STRING", "STRING", "INT", "INT")
    RETURN_NAMES = ("image", "mask", "depth", "normal", "zones", "prop_text", "camera_text", "width", "height")
    OUTPUT_TOOLTIPS = (
        "The props in smooth clay (the clay colour you picked) with a soft ground shadow, exactly as the view on "
        "the node shows them, at the width and height you set. Give it to an edit model as the reference picture.",
        "White where the props are and black everywhere else, the same size as the image.",
        "A depth picture: near is white, far is black. For depth control LoRAs and ControlNets.",
        "A normal picture: the direction each surface faces, as colours. For normal ControlNets.",
        "One flat colour per part (for example blue = glass, red = cap, yellow = label), so your prompt can say "
        "what each colour is made of. The node lists the colours of the prop you picked.",
        "The props in plain words: what each one is and its shape, and where each stands when there are several. "
        "Add it to your prompt.",
        "Only the camera in words: the view (front, three-quarter, side...), how high, and how much of the props "
        "fills the frame.",
        "The width of the picture in pixels, for an empty latent of the same size.",
        "The height of the picture in pixels, for an empty latent of the same size.",
    )
    FUNCTION = "run"
    CATEGORY = "👑 Pixaroma/🎨 Editors"

    def run(self, PropsState="{}", prompt=None, unique_id=None, **kwargs):
        st = parse_state(PropsState)

        def unavailable(indexes, message, stand_in):
            # Something reads it: a clear error. Nothing reads it: ComfyUI's blocker, never a blank stand-in that a
            # later run with the same inputs would be handed from the cache (load-3d.md #2).
            if outputs_consumed(prompt, unique_id, indexes):
                raise ValueError(message)
            b = _blocked(message)
            return b if b is not None else stand_in

        size = None
        pictures = {}
        for name in ("image", "depth", "normal", "zones"):
            path = _resolve_capture(st[name])
            if path:
                pictures[name] = _load_image(path)
                if size is None:
                    size = (int(pictures[name].shape[2]), int(pictures[name].shape[1]))
            else:
                pictures[name] = unavailable((_OUT[name],), NO_PICTURE.format(name),
                                             torch.zeros((1, 64, 64, 3), dtype=torch.float32))
        mask_path = _resolve_capture(st["mask"])
        if mask_path:
            mask = _load_mask(mask_path)
            if size is None:
                size = (int(mask.shape[2]), int(mask.shape[1]))
        else:
            mask = unavailable((_OUT["mask"],), NO_PICTURE.format("mask"),
                               torch.zeros((1, 64, 64), dtype=torch.float32))

        if st["prop_text"] is not None and st["camera_text"] is not None:
            prop_text, camera_text = st["prop_text"], st["camera_text"]
        else:
            prop_text = unavailable((5, 6), NO_TEXT, "")
            camera_text = prop_text

        if size is not None:
            w, h = size
        elif st["w"] is not None and st["h"] is not None:
            w, h = st["w"], st["h"]
        else:
            w = unavailable((7, 8), NO_SIZE, 0)
            h = w
        return (pictures["image"], mask, pictures["depth"], pictures["normal"], pictures["zones"],
                prop_text, camera_text, w, h)


NODE_CLASS_MAPPINGS = {CLASS: PixaromaProps}
NODE_DISPLAY_NAME_MAPPINGS = {CLASS: "Props Pixaroma"}
