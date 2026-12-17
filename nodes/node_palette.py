"""Palette Pixaroma - the main colours of a picture, or a picture locked to given colours.

Find colors: 3 to 12 main colours with hex, a plain name and their share.
Lock colors: moves the picture to a typed (or wired) list of hex codes, because
image models follow hex codes in a prompt poorly.

The settings live on the node (properties) and the browser injects them as the
hidden PaletteState. No IS_CHANGED: the state travels in the prompt. The colour
maths is in _palette_helpers.py (numpy + PIL). Patterns: .claude/patterns/palette.md
"""
import json

from . import _palette_helpers as P


def read_state(raw):
    """A clean state dict; anything missing or unreadable is the default."""
    try:
        data = json.loads(raw) if isinstance(raw, str) else raw
    except Exception:
        data = None
    if not isinstance(data, dict):
        data = {}

    def number(key, default, lo, hi):
        try:
            return min(hi, max(lo, int(round(float(data.get(key, default))))))
        except (TypeError, ValueError, OverflowError):
            return default

    return {
        "mode": "lock" if data.get("mode") == "lock" else "find",
        "count": number("count", 8, P.MIN_COLORS, P.MAX_COLORS),
        "text": data.get("text") if isinstance(data.get("text"), str) else "",
        "look": "flat" if data.get("look") == "flat" else "shade",
        "strength": number("strength", 100, 0, 100),
    }


class PixaromaPalette:
    DESCRIPTION = (
        "Palette Pixaroma - finds the main colors of a picture, or moves a picture to the colors you give it.\n\n"
        "Find colors: 3 to 12 main colors with their hex code, a plain color name and how much of the picture each "
        "one fills. Click a color to copy its hex. The names go into a prompt, the hex codes into any text input.\n\n"
        "Lock colors: type your brand colors as hex codes, or wire them in, and the picture is moved to them. "
        "Best on logos, posters and illustrations."
    )

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "image": ("IMAGE", {
                    "tooltip": "The picture to read the colors from, or to lock to your colors. A batch gets one "
                               "palette for all its pictures.",
                }),
            },
            "optional": {
                "colors": ("STRING", {
                    "forceInput": True,
                    "tooltip": "Hex codes from another node, for example the hex output of a second Palette. When "
                               "something is wired here the node locks the picture to these colors.",
                }),
            },
            "hidden": {"PaletteState": ("STRING", {"default": "{}"})},
        }

    RETURN_TYPES = ("IMAGE", "IMAGE", "STRING", "STRING")
    RETURN_NAMES = ("image", "swatches", "names", "hex")
    OUTPUT_TOOLTIPS = (
        "Find colors: the same picture, unchanged. Lock colors: the picture in your colors.",
        "A picture of the palette: every color with its name, hex code and share.",
        "The color names as text for a prompt, for example: cream white, pine green, bright orange.",
        "The hex codes as text, for example: #fbecd7, #0f3f25. Wire it into the colors input of another Palette.",
    )
    FUNCTION = "run"
    OUTPUT_NODE = True
    CATEGORY = "👑 Pixaroma/🖼️ Image"

    def run(self, image, colors=None, PaletteState="{}"):
        import numpy as np
        import torch

        st = read_state(PaletteState)
        # the face shows Lock whenever the input is wired, so a wired text decides here too
        lock = colors is not None or st["mode"] == "lock"
        pixels = torch.nan_to_num(image[..., :3].detach().cpu().float(), nan=0.0).clamp(0, 1)
        if pixels.shape[-1] < 3:
            pixels = pixels[..., :1].repeat(1, 1, 1, 3)
        frames = pixels.numpy()
        tall = self._tall(frames)

        out = image
        if not lock:
            found = P.find_palette(tall, st["count"])
        else:
            hexes = P.parse_hex_list(colors if colors is not None else st["text"])
            if not hexes:
                where = ("The text wired into colors has no hex code in it."
                         if colors is not None else "Lock colors has no colors yet.")
                raise ValueError("Palette Pixaroma: " + where + " Give it codes like #f66744, or use Find colors.")
            if st["strength"] > 0:
                done = self._lock(frames, P.lock_plan(tall, hexes), st)
                out, tall = torch.from_numpy(done), self._tall(done)
            found = [{"hex": x, "rgb": [int(x[i:i + 2], 16) for i in (1, 3, 5)], "share": s}
                     for x, s in zip(hexes, P.lock_shares(tall, hexes))]
        for c, name in zip(found, P.name_colors([c["hex"] for c in found])):
            c["name"] = name

        sheet = np.asarray(P.swatch_sheet(found), dtype=np.float32) / 255.0
        ui = {"mode": "lock" if lock else "find", "count": st["count"],
              "colors": [[c["hex"], c["name"], round(c["share"], 4)] for c in found]}
        return {
            "ui": {"pixaroma_palette": [ui]},
            "result": (out, torch.from_numpy(sheet)[None],
                       ", ".join(c["name"] for c in found), ", ".join(c["hex"] for c in found)),
        }

    @staticmethod
    def _tall(frames):
        """The batch as ONE tall uint8 picture (one palette for all of it), thinned on a long video."""
        import numpy as np

        b, h, w = frames.shape[:3]
        thin = max(1, int((b * h * w / 4_000_000) ** 0.5))
        small = frames[:, ::thin, ::thin]
        return np.rint(small.reshape(-1, small.shape[2], 3) * 255).astype(np.uint8)

    @staticmethod
    def _lock(frames, plan, st):
        import comfy.model_management as mm
        import comfy.utils
        import numpy as np

        paint = P.lock_flat if st["look"] == "flat" else P.lock_shaded
        k = st["strength"] / 100.0
        out = np.empty_like(frames)
        bar = comfy.utils.ProgressBar(len(frames))
        for i, frame in enumerate(frames):
            mm.throw_exception_if_processing_interrupted()
            done = paint(frame, plan)
            out[i] = done if k >= 1 else frame + (done - frame) * k
            bar.update(1)
        return out


NODE_CLASS_MAPPINGS = {"PixaromaPalette": PixaromaPalette}
NODE_DISPLAY_NAME_MAPPINGS = {"PixaromaPalette": "Palette Pixaroma"}
